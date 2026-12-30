import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  applicationDecisions,
  applications,
  contracts,
  installmentSchedules,
  members,
  prospects,
} from "../db/schema";
import type { Bindings } from "../env";
import { createUuidV7 } from "../db/id";
import { withOperator } from "../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(value + "T00:00:00.000Z"));

function addCalendarMonths(firstDueDate: Date, offset: number) {
  return new Date(Date.UTC(
    firstDueDate.getUTCFullYear(),
    firstDueDate.getUTCMonth() + offset,
    firstDueDate.getUTCDate(),
  ));
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "23505";
}

router.post("/applications/:id/contract", async (context) =>
  withOperator(context, async (database) => {
    const applicationId = z.string().uuid().safeParse(context.req.param("id"));
    if (!applicationId.success) {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID Pengajuan tidak valid." } }, 422);
    }

    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Body harus berupa JSON yang valid." } }, 422);
    }
    const parsed = z.object({ bookingDate: dateOnly }).strict().safeParse(body);
    if (!parsed.success) {
      return context.json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Tanggal Pemesanan tidak valid.", details: parsed.error.issues },
      }, 422);
    }

    try {
      const result = await database.transaction(async (transaction) => {
        const [application] = await transaction.select({
          id: applications.id,
          prospectId: applications.prospectId,
          memberId: applications.memberId,
          applicationType: applications.applicationType,
          previousContractNumber: applications.previousContractNumber,
        })
          .from(applications)
          .where(eq(applications.id, applicationId.data))
          .for("update")
          .limit(1);

        if (!application) return { kind: "not_found" as const };
        const [decision] = await transaction.select({
          id: applicationDecisions.id,
          outcome: applicationDecisions.outcome,
          contractNumber: applicationDecisions.contractNumber,
          finalTenorMonths: applicationDecisions.finalTenorMonths,
          finalMonthlyInstallmentAmount: applicationDecisions.finalMonthlyInstallmentAmount,
          firstDueDate: applicationDecisions.firstDueDate,
        }).from(applicationDecisions)
          .where(eq(applicationDecisions.applicationId, application.id))
          .limit(1);
        if (
          !decision ||
          (decision.outcome !== "APPROVED" && decision.outcome !== "APPROVED_WITH_CHANGES") ||
          !decision.contractNumber ||
          !decision.finalTenorMonths ||
          !decision.finalMonthlyInstallmentAmount ||
          !decision.firstDueDate
        ) return { kind: "not_ready" as const };

        const [existingContract] = await transaction.select({ id: contracts.id })
          .from(contracts).where(eq(contracts.applicationId, application.id)).limit(1);
        if (existingContract) return { kind: "already_recorded" as const };

        // Serialize contract creation for every application belonging to this member.
        const [member] = await transaction.select({ id: members.id })
          .from(members).where(eq(members.id, application.memberId)).for("update").limit(1);
        if (!member) return { kind: "not_found" as const };

        const activeContracts = await transaction.select({
          id: contracts.id,
          applicationId: contracts.applicationId,
          contractNumber: applicationDecisions.contractNumber,
        })
          .from(contracts)
          .innerJoin(applications, eq(applications.id, contracts.applicationId))
          .innerJoin(applicationDecisions, eq(applicationDecisions.id, contracts.applicationDecisionId))
          .where(and(
            eq(applications.memberId, application.memberId),
            eq(contracts.status, "ACTIVE"),
          ))
          .for("update");

        let topUpContractId: string | null = null;
        if (activeContracts.length > 0) {
          const matchingOldContract = activeContracts.find(
            (item) => item.contractNumber === application.previousContractNumber,
          );
          if (
            application.applicationType !== "REPEAT_ORDER" ||
            !application.previousContractNumber ||
            !matchingOldContract ||
            activeContracts.length !== 1
          ) return { kind: "active_contract_exists" as const };

          await transaction.update(contracts)
            .set({ status: "PAID_OFF", closureSource: "TOP_UP", updatedAt: new Date() })
            .where(eq(contracts.id, matchingOldContract.id));
          topUpContractId = matchingOldContract.id;
        }

        const contractId = createUuidV7();
        await transaction.insert(contracts).values({
          id: contractId,
          applicationId: application.id,
          applicationDecisionId: decision.id,
          bookingDate: parsed.data.bookingDate,
        });

        const schedules = Array.from({ length: decision.finalTenorMonths }, (_, index) => ({
          id: createUuidV7(),
          contractId,
          installmentNumber: index + 1,
          dueDate: addCalendarMonths(decision.firstDueDate!, index),
          amount: decision.finalMonthlyInstallmentAmount!,
        }));
        await transaction.insert(installmentSchedules).values(schedules);

        await transaction.update(prospects)
          .set({ status: "COMPLETED", updatedAt: new Date() })
          .where(eq(prospects.id, application.prospectId));

        return {
          kind: "created" as const,
          contractId,
          contractNumber: decision.contractNumber,
          bookingDate: parsed.data.bookingDate,
          installmentCount: schedules.length,
          topUpContractId,
        };
      });

      if (result.kind === "not_found") {
        return context.json({ success: false, error: { code: "NOT_FOUND", message: "Pengajuan atau Anggota tidak ditemukan." } }, 404);
      }
      if (result.kind === "not_ready") {
        return context.json({ success: false, error: { code: "CONTRACT_NOT_READY", message: "Pengajuan belum memiliki Keputusan yang disetujui dan lengkap." } }, 409);
      }
      if (result.kind === "already_recorded") {
        return context.json({ success: false, error: { code: "CONTRACT_ALREADY_EXISTS", message: "Kontrak untuk Pengajuan ini sudah dicatat." } }, 409);
      }
      if (result.kind === "active_contract_exists") {
        return context.json({ success: false, error: { code: "ACTIVE_CONTRACT_EXISTS", message: "Anggota masih memiliki Kontrak aktif yang bukan bagian proses top-up ini." } }, 409);
      }

      return context.json({
        success: true,
        data: {
          id: result.contractId,
          applicationId: applicationId.data,
          contractNumber: result.contractNumber,
          bookingDate: result.bookingDate.toISOString().slice(0, 10),
          installmentCount: result.installmentCount,
          topUpClosedContractId: result.topUpContractId,
          status: "ACTIVE",
        },
      }, 201);
    } catch (error) {
      if (isUniqueViolation(error)) {
        return context.json({
          success: false,
          error: { code: "CONTRACT_CONFLICT", message: "Kontrak atau nomor Kontrak sudah tercatat." },
        }, 409);
      }
      throw error;
    }
  }),
);

export default router;
