import { Hono } from "hono";
import { and, eq, sum } from "drizzle-orm";
import { z } from "zod";
import { contracts, installmentSchedules, payments } from "../db/schema";
import type { Bindings } from "../env";
import { createUuidV7 } from "../db/id";
import { withOperator } from "../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();
const maxBigint = 9_223_372_036_854_775_807n;
const money = z.union([
  z.string().regex(/^[1-9]\d{0,18}$/).transform((value) => BigInt(value)),
  z.number().int().positive().safe().transform((value) => BigInt(value)),
]).refine((value) => value <= maxBigint, "Nominal melebihi batas bigint PostgreSQL.");
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(value + "T00:00:00.000Z"));

const paymentSchema = z.object({
  paymentDate: dateOnly,
  amount: money,
  paymentMethod: z.enum(["PRINT_RV", "OFFICE", "RETAIL", "TRANSFER"]),
  notes: z.string().trim().max(1000).nullable().optional(),
}).strict();

function uniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "23505";
}

router.post("/installments/:id/payments", async (context) =>
  withOperator(context, async (database) => {
    const scheduleId = z.string().uuid().safeParse(context.req.param("id"));
    if (!scheduleId.success) {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID angsuran tidak valid." } }, 422);
    }

    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Body harus berupa JSON yang valid." } }, 422);
    }
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return context.json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Data pembayaran tidak valid.", details: parsed.error.issues },
      }, 422);
    }

    const result = await database.transaction(async (transaction) => {
      const [scheduleRef] = await transaction.select({
        id: installmentSchedules.id,
        contractId: installmentSchedules.contractId,
      }).from(installmentSchedules)
        .where(eq(installmentSchedules.id, scheduleId.data))
        .limit(1);
      if (!scheduleRef) return { kind: "not_found" as const };

      // Serialize payments for all installments under the same contract.
      const [contract] = await transaction.select({
        id: contracts.id,
        status: contracts.status,
      }).from(contracts)
        .where(eq(contracts.id, scheduleRef.contractId))
        .for("update")
        .limit(1);
      if (!contract) return { kind: "not_found" as const };
      if (contract.status !== "ACTIVE") return { kind: "contract_closed" as const };

      const [schedule] = await transaction.select()
        .from(installmentSchedules)
        .where(eq(installmentSchedules.id, scheduleId.data))
        .for("update")
        .limit(1);
      if (!schedule) return { kind: "not_found" as const };

      const [paidRow] = await transaction.select({
        total: sum(payments.amount),
      }).from(payments)
        .where(eq(payments.installmentScheduleId, schedule.id));
      const alreadyPaid = BigInt(paidRow?.total ?? "0");
      const remaining = schedule.amount - alreadyPaid;
      if (remaining <= 0n) return { kind: "already_paid" as const };
      if (parsed.data.amount > remaining) {
        return { kind: "overpayment" as const, remaining };
      }

      const [payment] = await transaction.insert(payments).values({
        id: createUuidV7(),
        installmentScheduleId: schedule.id,
        paymentDate: parsed.data.paymentDate,
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        notes: parsed.data.notes || null,
      }).returning();

      const allSchedules = await transaction.select({
        id: installmentSchedules.id,
        amount: installmentSchedules.amount,
      }).from(installmentSchedules)
        .where(eq(installmentSchedules.contractId, contract.id));
      const allPayments = allSchedules.length
        ? await transaction.select({
            scheduleId: payments.installmentScheduleId,
            total: sum(payments.amount),
          }).from(payments)
            .innerJoin(installmentSchedules, eq(installmentSchedules.id, payments.installmentScheduleId))
            .where(eq(installmentSchedules.contractId, contract.id))
            .groupBy(payments.installmentScheduleId)
        : [];
      const totals = new Map(allPayments.map((item) => [item.scheduleId, BigInt(item.total ?? "0")]));
      const allPaid = allSchedules.length > 0 &&
        allSchedules.every((item) => (totals.get(item.id) ?? 0n) >= item.amount);

      if (allPaid) {
        await transaction.update(contracts).set({
          status: "PAID_OFF",
          closureSource: "PAYMENT",
          updatedAt: new Date(),
        }).where(eq(contracts.id, contract.id));
      }

      return {
        kind: "created" as const,
        payment,
        remaining: remaining - parsed.data.amount,
        contractPaidOff: allPaid,
      };
    });

    if (result.kind === "not_found") {
      return context.json({ success: false, error: { code: "NOT_FOUND", message: "Angsuran atau Kontrak tidak ditemukan." } }, 404);
    }
    if (result.kind === "contract_closed") {
      return context.json({ success: false, error: { code: "CONTRACT_CLOSED", message: "Pembayaran tidak dapat ditambahkan ke Kontrak yang sudah ditutup." } }, 409);
    }
    if (result.kind === "already_paid") {
      return context.json({ success: false, error: { code: "INSTALLMENT_ALREADY_PAID", message: "Angsuran sudah lunas." } }, 409);
    }
    if (result.kind === "overpayment") {
      return context.json({
        success: false,
        error: { code: "PAYMENT_EXCEEDS_REMAINING", message: "Nominal pembayaran melebihi sisa angsuran.", details: { remainingAmount: result.remaining.toString() } },
      }, 409);
    }

    return context.json({
      success: true,
      data: {
        id: result.payment.id,
        installmentScheduleId: result.payment.installmentScheduleId,
        paymentDate: result.payment.paymentDate.toISOString().slice(0, 10),
        amount: result.payment.amount.toString(),
        paymentMethod: result.payment.paymentMethod,
        notes: result.payment.notes,
        remainingAmount: result.remaining.toString(),
        contractPaidOff: result.contractPaidOff,
        createdAt: result.payment.createdAt.toISOString(),
      },
    }, 201);
  }),
);

router.get("/contracts/:id/payments", async (context) =>
  withOperator(context, async (database) => {
    const contractId = z.string().uuid().safeParse(context.req.param("id"));
    if (!contractId.success) {
      return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID Kontrak tidak valid." } }, 422);
    }
    const [contract] = await database.select({ id: contracts.id })
      .from(contracts).where(eq(contracts.id, contractId.data)).limit(1);
    if (!contract) {
      return context.json({ success: false, error: { code: "NOT_FOUND", message: "Kontrak tidak ditemukan." } }, 404);
    }
    const rows = await database.select({
      scheduleId: installmentSchedules.id,
      installmentNumber: installmentSchedules.installmentNumber,
      dueDate: installmentSchedules.dueDate,
      scheduledAmount: installmentSchedules.amount,
      paymentId: payments.id,
      paymentDate: payments.paymentDate,
      paymentAmount: payments.amount,
      paymentMethod: payments.paymentMethod,
      notes: payments.notes,
      createdAt: payments.createdAt,
    }).from(installmentSchedules)
      .leftJoin(payments, eq(payments.installmentScheduleId, installmentSchedules.id))
      .where(eq(installmentSchedules.contractId, contractId.data))
      .orderBy(installmentSchedules.installmentNumber, payments.paymentDate);
    const grouped = new Map<string, {
      id: string; installmentNumber: number; dueDate: string; amount: string;
      paidAmount: bigint; remainingAmount: bigint; payments: Array<Record<string, unknown>>;
    }>();
    for (const row of rows) {
      let item = grouped.get(row.scheduleId);
      if (!item) {
        item = {
          id: row.scheduleId,
          installmentNumber: row.installmentNumber,
          dueDate: row.dueDate.toISOString().slice(0, 10),
          amount: row.scheduledAmount.toString(),
          paidAmount: 0n,
          remainingAmount: row.scheduledAmount,
          payments: [],
        };
        grouped.set(row.scheduleId, item);
      }
      if (row.paymentId) {
        item.paidAmount += row.paymentAmount ?? 0n;
        item.payments.push({
          id: row.paymentId,
          paymentDate: row.paymentDate?.toISOString().slice(0, 10),
          amount: row.paymentAmount?.toString(),
          paymentMethod: row.paymentMethod,
          notes: row.notes,
          createdAt: row.createdAt?.toISOString(),
        });
      }
    }
    const data = Array.from(grouped.values()).map((item) => ({
      ...item,
      paidAmount: item.paidAmount.toString(),
      remainingAmount: (BigInt(item.amount) - item.paidAmount).toString(),
    }));
    return context.json({ success: true, data });
  }),
);

export default router;
