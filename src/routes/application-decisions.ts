import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  applicationDecisions,
  applications,
  contracts,
  documentAttachments,
  documentRequirements,
  documents,
  prospects,
} from "../db/schema";
import type { Bindings } from "../env";
import { withOperator } from "../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();
const maxPostgresBigint = 9_223_372_036_854_775_807n;
const money = z.union([
  z.string().regex(/^[1-9]\\d{0,18}$/).transform((value) => BigInt(value)),
  z.number().int().positive().safe().transform((value) => BigInt(value)),
]).refine((value) => value <= maxPostgresBigint, "Nominal melebihi batas bigint PostgreSQL.");
const dateOnly = z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(value + "T00:00:00.000Z"));

const decisionSchema = z.discriminatedUnion("outcome", [
  z.object({
    outcome: z.literal("APPROVED"),
    contractNumber: z.string().trim().min(1).max(100),
    finalLoanAmount: money,
    finalTenorMonths: z.number().int().positive().safe(),
    finalMonthlyInstallmentAmount: money,
    firstDueDate: dateOnly,
    notes: z.string().trim().max(2000).nullable().optional(),
  }).strict(),
  z.object({
    outcome: z.literal("APPROVED_WITH_CHANGES"),
    contractNumber: z.string().trim().min(1).max(100),
    finalLoanAmount: money,
    finalTenorMonths: z.number().int().positive().safe(),
    finalMonthlyInstallmentAmount: money,
    firstDueDate: dateOnly,
    notes: z.string().trim().min(1).max(2000),
  }).strict(),
  z.object({
    outcome: z.literal("REJECTED"),
    notes: z.string().trim().min(1).max(2000),
  }).strict(),
  z.object({
    outcome: z.literal("CANCELED"),
    notes: z.string().trim().min(1).max(2000),
  }).strict(),
]);

function invalid(context: Parameters<typeof withOperator>[0], issues: unknown) {
  return context.json({
    success: false,
    error: { code: "VALIDATION_ERROR", message: "Data Keputusan tidak valid.", details: issues },
  }, 422);
}

function dateString(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

async function findMissingRequiredSlots(database: Parameters<Parameters<typeof withOperator>[1]>[0], applicationId: string) {
  const requirements = await database
    .select({ id: documentRequirements.id, slotCode: documentRequirements.slotCode, minFiles: documentRequirements.minFiles })
    .from(documentRequirements)
    .where(eq(documentRequirements.ownerType, "APPLICATION"));
  const required = requirements.filter((item) => item.minFiles > 0);
  if (required.length === 0) return [];

  const attached = await database
    .select({
      requirementId: documentAttachments.requirementId,
      documentId: documents.id,
    })
    .from(documentAttachments)
    .innerJoin(documents, eq(documents.id, documentAttachments.documentId))
    .where(and(
      eq(documentAttachments.applicationId, applicationId),
      eq(documentAttachments.isActive, true),
      eq(documents.status, "ACTIVE"),
    ));

  const counts = new Map<string, number>();
  for (const item of attached) counts.set(item.requirementId, (counts.get(item.requirementId) ?? 0) + 1);
  return required.filter((item) => (counts.get(item.id) ?? 0) < item.minFiles).map((item) => item.slotCode);
}

router.put("/applications/:id/decision", (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return invalid(context, id.error.issues);

    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return invalid(context, [{ message: "Body harus berupa JSON yang valid." }]);
    }

    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) return invalid(context, parsed.error.issues);
    const value = parsed.data;

    if ((value.outcome === "APPROVED" || value.outcome === "APPROVED_WITH_CHANGES") &&
      value.firstDueDate.getUTCDate() > 24) {
      return invalid(context, [{ path: ["firstDueDate"], message: "Tanggal jatuh tempo pertama harus berada pada tanggal 1–24." }]);
    }

    const result = await database.transaction(async (transaction) => {
      const [application] = await transaction
        .select({ id: applications.id, prospectId: applications.prospectId })
        .from(applications)
        .where(eq(applications.id, id.data))
        .for("update")
        .limit(1);

      if (!application) return { kind: "not_found" as const };

      const [existing] = await transaction
        .select()
        .from(applicationDecisions)
        .where(eq(applicationDecisions.applicationId, id.data))
        .limit(1);

      const [existingContract] = await transaction
        .select({ id: contracts.id })
        .from(contracts)
        .where(eq(contracts.applicationId, id.data))
        .limit(1);

      if (existingContract || existing?.outcome === "REJECTED" || existing?.outcome === "CANCELED") {
        return { kind: "locked" as const };
      }

      const missingSlots = await findMissingRequiredSlots(transaction, id.data);
      if (missingSlots.length > 0) return { kind: "documents_incomplete" as const, missingSlots };

      const approved = "contractNumber" in value;
      const fields = {
        outcome: value.outcome,
        contractNumber: approved ? value.contractNumber : null,
        finalLoanAmount: approved ? value.finalLoanAmount : null,
        finalTenorMonths: approved ? value.finalTenorMonths : null,
        finalMonthlyInstallmentAmount: approved ? value.finalMonthlyInstallmentAmount : null,
        firstDueDate: approved ? value.firstDueDate : null,
        notes: value.notes?.trim() || null,
        updatedAt: new Date(),
      };

      let decision;
      if (existing) {
        [decision] = await transaction
          .update(applicationDecisions)
          .set(fields)
          .where(eq(applicationDecisions.id, existing.id))
          .returning();
      } else {
        [decision] = await transaction
          .insert(applicationDecisions)
          .values({ applicationId: id.data, ...fields })
          .returning();
      }

      if (value.outcome === "REJECTED") {
        await transaction.update(prospects)
          .set({ status: "COMPLETED", updatedAt: new Date() })
          .where(eq(prospects.id, application.prospectId));
      } else if (value.outcome === "CANCELED") {
        await transaction.update(prospects)
          .set({ status: "CANCELED", updatedAt: new Date() })
          .where(eq(prospects.id, application.prospectId));
      }

      return { kind: "saved" as const, decision };
    });

    if (result.kind === "not_found") {
      return context.json({ success: false, error: { code: "NOT_FOUND", message: "Pengajuan tidak ditemukan." } }, 404);
    }
    if (result.kind === "locked") {
      return context.json({ success: false, error: { code: "DECISION_LOCKED", message: "Keputusan sudah final atau Kontrak telah dicatat." } }, 409);
    }
    if (result.kind === "documents_incomplete") {
      return context.json({
        success: false,
        error: {
          code: "APPLICATION_DOCUMENTS_INCOMPLETE",
          message: "Dokumen wajib Pengajuan belum lengkap.",
          details: { missingSlots: result.missingSlots },
        },
      }, 409);
    }

    const row = result.decision;
    return context.json({
      success: true,
      data: {
        id: row.id,
        applicationId: row.applicationId,
        outcome: row.outcome,
        contractNumber: row.contractNumber,
        finalLoanAmount: row.finalLoanAmount?.toString() ?? null,
        finalTenorMonths: row.finalTenorMonths,
        finalMonthlyInstallmentAmount: row.finalMonthlyInstallmentAmount?.toString() ?? null,
        firstDueDate: dateString(row.firstDueDate),
        notes: row.notes,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      },
    });
  }),
);

router.get("/applications/:id/decision", (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return invalid(context, id.error.issues);

    const [row] = await database
      .select()
      .from(applicationDecisions)
      .where(eq(applicationDecisions.applicationId, id.data))
      .limit(1);

    if (!row) {
      return context.json({ success: false, error: { code: "NOT_FOUND", message: "Keputusan belum dicatat." } }, 404);
    }

    return context.json({
      success: true,
      data: {
        id: row.id,
        applicationId: row.applicationId,
        outcome: row.outcome,
        contractNumber: row.contractNumber,
        finalLoanAmount: row.finalLoanAmount?.toString() ?? null,
        finalTenorMonths: row.finalTenorMonths,
        finalMonthlyInstallmentAmount: row.finalMonthlyInstallmentAmount?.toString() ?? null,
        firstDueDate: dateString(row.firstDueDate),
        notes: row.notes,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      },
    });
  }),
);

export default router;
