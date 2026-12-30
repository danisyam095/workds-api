import { Hono } from "hono";
import { and, eq, ne, sum } from "drizzle-orm";
import { z } from "zod";
import { contracts, installmentSchedules, payments } from "../../db/schema";
import type { Bindings } from "../../env";
import { createUuidV7 } from "../../db/id";
import { withOperator, type RequestDatabase } from "../../http/with-operator";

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


const paymentUpdateSchema = z.object({
  paymentDate: dateOnly.optional(),
  amount: money.optional(),
  paymentMethod: z.enum(["PRINT_RV", "OFFICE", "RETAIL", "TRANSFER"]).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

async function refreshContractStatus(transaction: RequestDatabase, contractId: string) {
  const [contract] = await transaction.select({ status: contracts.status, closureSource: contracts.closureSource })
    .from(contracts).where(eq(contracts.id, contractId)).for("update").limit(1);
  if (!contract || (contract.status === "PAID_OFF" && contract.closureSource === "TOP_UP")) return;
  const schedules = await transaction.select({ id: installmentSchedules.id, amount: installmentSchedules.amount })
    .from(installmentSchedules).where(eq(installmentSchedules.contractId, contractId));
  const paidRows = await transaction.select({
    scheduleId: payments.installmentScheduleId, total: sum(payments.amount),
  }).from(payments)
    .innerJoin(installmentSchedules, eq(installmentSchedules.id, payments.installmentScheduleId))
    .where(eq(installmentSchedules.contractId, contractId))
    .groupBy(payments.installmentScheduleId);
  const totals = new Map(paidRows.map((row) => [row.scheduleId, BigInt(row.total ?? "0")]));
  const allPaid = schedules.length > 0 && schedules.every((schedule) => (totals.get(schedule.id) ?? 0n) >= schedule.amount);
  await transaction.update(contracts).set({
    status: allPaid ? "PAID_OFF" : "ACTIVE",
    closureSource: allPaid ? "PAYMENT" : null,
    updatedAt: new Date(),
  }).where(eq(contracts.id, contractId));
}

router.patch("/payments/:id", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID pembayaran tidak valid." } }, 422);
    let body: unknown;
    try { body = await context.req.json(); } catch { return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Body harus JSON." } }, 422); }
    const parsed = paymentUpdateSchema.safeParse(body);
    if (!parsed.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Data pembayaran tidak valid.", details: parsed.error.issues } }, 422);
    const result = await database.transaction(async (tx) => {
      const [ref] = await tx.select({
        payment: payments,
        contractId: contracts.id,
        contractStatus: contracts.status,
        closureSource: contracts.closureSource,
      }).from(payments)
        .innerJoin(installmentSchedules, eq(installmentSchedules.id, payments.installmentScheduleId))
        .innerJoin(contracts, eq(contracts.id, installmentSchedules.contractId))
        .where(eq(payments.id, id.data)).limit(1);
      if (!ref) return { kind: "missing" as const };
      const [lockedContract] = await tx.select({ status: contracts.status, closureSource: contracts.closureSource })
        .from(contracts).where(eq(contracts.id, ref.contractId)).for("update").limit(1);
      if (lockedContract?.status === "PAID_OFF" && lockedContract.closureSource === "TOP_UP") return { kind: "locked" as const };
      const [payment] = await tx.select().from(payments).where(eq(payments.id, id.data)).for("update").limit(1);
      if (!payment) return { kind: "missing" as const };
      const [schedule] = await tx.select().from(installmentSchedules).where(eq(installmentSchedules.id, payment.installmentScheduleId)).for("update").limit(1);
      if (!schedule) return { kind: "missing" as const };
      const [sumRow] = await tx.select({ total: sum(payments.amount) }).from(payments)
        .where(and(eq(payments.installmentScheduleId, schedule.id), ne(payments.id, payment.id)));
      const alreadyPaid = BigInt(sumRow?.total ?? "0");
      const newAmount = parsed.data.amount ?? payment.amount;
      if (alreadyPaid + newAmount > schedule.amount) return { kind: "overpayment" as const, remaining: schedule.amount - alreadyPaid };
      const [updated] = await tx.update(payments).set({
        ...parsed.data,
        updatedAt: new Date(),
      }).where(eq(payments.id, payment.id)).returning();
      await refreshContractStatus(tx as unknown as RequestDatabase, ref.contractId);
      return { kind: "updated" as const, payment: updated };
    });
    if (result.kind === "missing") return context.json({ success: false, error: { code: "NOT_FOUND", message: "Pembayaran tidak ditemukan." } }, 404);
    if (result.kind === "locked") return context.json({ success: false, error: { code: "CONTRACT_CLOSED", message: "Pembayaran pada Kontrak top-up yang sudah ditutup tidak dapat diubah." } }, 409);
    if (result.kind === "overpayment") return context.json({ success: false, error: { code: "PAYMENT_EXCEEDS_REMAINING", message: "Nominal melebihi sisa angsuran.", details: { remainingAmount: result.remaining.toString() } } }, 409);
    return context.json({ success: true, data: { ...result.payment, amount: result.payment.amount.toString(), paymentDate: result.payment.paymentDate.toISOString().slice(0,10) } });
  }),
);

router.delete("/payments/:id", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID pembayaran tidak valid." } }, 422);
    const result = await database.transaction(async (tx) => {
      const [ref] = await tx.select({
        contractId: contracts.id,
        contractStatus: contracts.status,
        closureSource: contracts.closureSource,
      }).from(payments)
        .innerJoin(installmentSchedules, eq(installmentSchedules.id, payments.installmentScheduleId))
        .innerJoin(contracts, eq(contracts.id, installmentSchedules.contractId))
        .where(eq(payments.id, id.data)).limit(1);
      if (!ref) return { kind: "missing" as const };
      const [lockedContract] = await tx.select({ status: contracts.status, closureSource: contracts.closureSource })
        .from(contracts).where(eq(contracts.id, ref.contractId)).for("update").limit(1);
      if (lockedContract?.status === "PAID_OFF" && lockedContract.closureSource === "TOP_UP") return { kind: "locked" as const };
      const [payment] = await tx.select().from(payments).where(eq(payments.id, id.data)).for("update").limit(1);
      if (!payment) return { kind: "missing" as const };
      await tx.delete(payments).where(eq(payments.id, payment.id));
      await refreshContractStatus(tx as unknown as RequestDatabase, ref.contractId);
      return { kind: "deleted" as const };
    });
    if (result.kind === "missing") return context.json({ success: false, error: { code: "NOT_FOUND", message: "Pembayaran tidak ditemukan." } }, 404);
    if (result.kind === "locked") return context.json({ success: false, error: { code: "CONTRACT_CLOSED", message: "Pembayaran pada Kontrak top-up yang sudah ditutup tidak dapat dihapus." } }, 409);
    return context.json({ success: true, data: { id: id.data, deleted: true } });
  }),
);

export default router;
