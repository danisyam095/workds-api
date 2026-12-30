import { Hono } from "hono";
import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import {
  applicationDecisions,
  applications,
  contracts,
  holidays,
  installmentSchedules,
  members,
  monthlyTargets,
  payments,
} from "../../db/schema";
import type { Bindings } from "../../env";
import { withOperator } from "../../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(value + "T00:00:00.000Z"));

function jakartaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}
function iso(date: Date) { return date.toISOString().slice(0, 10); }
function addDays(date: Date, days: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}
function clampDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate())));
}
function roundUp500k(amount: bigint) {
  const step = 500_000n;
  return ((amount + step - 1n) / step) * step;
}
function dateRangeActual(rows: Array<{ bookingDate: Date; amount: bigint }>, from: Date, to: Date) {
  return rows.reduce((total, row) =>
    row.bookingDate >= from && row.bookingDate <= to ? total + row.amount : total, 0n);
}

router.get("/reports/performance", async (context) =>
  withOperator(context, async (database) => {
    const parsed = z.object({ asOf: dateOnly.optional() }).safeParse(context.req.query());
    if (!parsed.success) return context.json({
      success: false, error: { code: "VALIDATION_ERROR", message: "Tanggal laporan tidak valid.", details: parsed.error.issues },
    }, 422);
    const asOf = parsed.data.asOf ?? new Date(jakartaToday() + "T00:00:00.000Z");
    const year = asOf.getUTCFullYear();
    const month = asOf.getUTCMonth();
    const day = asOf.getUTCDate();
    const monthStart = new Date(Date.UTC(year, month, 1));
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const priorMonthStart = new Date(Date.UTC(year, month - 1, 1));
    const priorMonthEnd = clampDate(year, month - 1, day);
    const priorYearStart = new Date(Date.UTC(year - 1, 0, 1));
    const priorYearEnd = clampDate(year - 1, month, day);
    const [contractsRows, holidayRows, targetRows] = await Promise.all([
      database.select({
        bookingDate: contracts.bookingDate,
        amount: applicationDecisions.finalLoanAmount,
      }).from(contracts)
        .innerJoin(applicationDecisions, eq(applicationDecisions.id, contracts.applicationDecisionId))
        .where(lte(contracts.bookingDate, asOf)),
      database.select({ date: holidays.date }).from(holidays)
        .where(and(gte(holidays.date, monthStart), lte(holidays.date, new Date(Date.UTC(year, month + 1, 0))))),
      database.select().from(monthlyTargets)
        .where(and(
          eq(monthlyTargets.year, year),
          eq(monthlyTargets.month, month + 1),
        )).limit(1),
    ]);
    const facts = contractsRows.filter((row): row is { bookingDate: Date; amount: bigint } => row.amount !== null);
    const dtd = dateRangeActual(facts, asOf, asOf);
    const dtdPrior = dateRangeActual(facts, priorMonthEnd, priorMonthEnd);
    const mtd = dateRangeActual(facts, monthStart, asOf);
    const mtdPrior = dateRangeActual(facts, priorMonthStart, priorMonthEnd);
    const ytd = dateRangeActual(facts, yearStart, asOf);
    const ytdPrior = dateRangeActual(facts, priorYearStart, priorYearEnd);
    const holidaySet = new Set(holidayRows.map((row) => iso(row.date)));
    const isHoliday = holidaySet.has(iso(asOf));
    let remainingHke = 0;
    for (let cursor = isHoliday ? addDays(asOf, 1) : asOf; cursor.getTime() <= new Date(Date.UTC(year, month + 1, 0)).getTime(); cursor = addDays(cursor, 1)) {
      if (!holidaySet.has(iso(cursor))) remainingHke += 1;
    }
    const target = targetRows[0]?.targetAmount ?? null;
    const remaining = target === null ? null : target > mtd ? target - mtd : 0n;
    const dailyRequired = remaining === null ? null :
      remaining === 0n ? 0n :
      remainingHke === 0 ? null : roundUp500k((remaining + BigInt(remainingHke) - 1n) / BigInt(remainingHke));

    return context.json({
      success: true,
      data: {
        asOf: iso(asOf),
        currency: "IDR",
        actuals: {
          dtd: { current: dtd.toString(), previousMonthComparable: dtdPrior.toString() },
          mtd: { current: mtd.toString(), previousMonthComparable: mtdPrior.toString() },
          ytd: { current: ytd.toString(), previousYearComparable: ytdPrior.toString() },
        },
        target: {
          monthlyTarget: target?.toString() ?? null,
          mtdActual: mtd.toString(),
          remainingAmount: remaining?.toString() ?? null,
          remainingHke,
          dailyRequiredAmount: dailyRequired?.toString() ?? null,
          explanation: target === null ? "Target bulan ini belum diatur." :
            remaining === 0n ? "Target bulanan sudah tercapai." :
            remainingHke === 0 ? "Target belum tercapai dan tidak ada sisa HKE pada bulan ini." : null,
        },
        methodology: {
          bookingDateBasis: "Tanggal Pemesanan Kontrak",
          actualAmountBasis: "Final Loan Amount pada Keputusan",
          hke: "Hari kalender termasuk akhir pekan; hanya tanggal pada kalender libur manual yang dikecualikan.",
          dailyRounding: "Dibulatkan ke atas ke kelipatan Rp500.000.",
        },
      },
    });
  }),
);

router.get("/reports/ro/:memberId", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("memberId"));
    if (!id.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID Anggota tidak valid." } }, 422);
    const [member] = await database.select({ id: members.id, name: members.name, nationalId: members.nationalId })
      .from(members).where(eq(members.id, id.data)).limit(1);
    if (!member) return context.json({ success: false, error: { code: "NOT_FOUND", message: "Anggota tidak ditemukan." } }, 404);
    const rows = await database.select({
      contractId: contracts.id,
      bookingDate: contracts.bookingDate,
      status: contracts.status,
      closureSource: contracts.closureSource,
      contractNumber: applicationDecisions.contractNumber,
      finalLoanAmount: applicationDecisions.finalLoanAmount,
      installmentNumber: installmentSchedules.installmentNumber,
      dueDate: installmentSchedules.dueDate,
      scheduledAmount: installmentSchedules.amount,
      paymentDate: payments.paymentDate,
      paymentAmount: payments.amount,
    }).from(applications)
      .innerJoin(contracts, eq(contracts.applicationId, applications.id))
      .innerJoin(applicationDecisions, eq(applicationDecisions.id, contracts.applicationDecisionId))
      .leftJoin(installmentSchedules, eq(installmentSchedules.contractId, contracts.id))
      .leftJoin(payments, eq(payments.installmentScheduleId, installmentSchedules.id))
      .where(eq(applications.memberId, member.id))
      .orderBy(contracts.bookingDate, installmentSchedules.installmentNumber, payments.paymentDate);
    const contractsMap = new Map<string, {
      id: string; contractNumber: string | null; bookingDate: string; status: string;
      closureSource: string | null; finalLoanAmount: string | null;
      installments: Map<number, { dueDate: string; amount: bigint; paid: bigint; payments: Array<{ date: string; amount: string }> }>;
    }>();
    for (const row of rows) {
      let item = contractsMap.get(row.contractId);
      if (!item) {
        item = {
          id: row.contractId, contractNumber: row.contractNumber,
          bookingDate: iso(row.bookingDate), status: row.status, closureSource: row.closureSource,
          finalLoanAmount: row.finalLoanAmount?.toString() ?? null, installments: new Map(),
        };
        contractsMap.set(row.contractId, item);
      }
      if (row.installmentNumber !== null && row.dueDate && row.scheduledAmount !== null) {
        let installment = item.installments.get(row.installmentNumber);
        if (!installment) {
          installment = { dueDate: iso(row.dueDate), amount: row.scheduledAmount, paid: 0n, payments: [] };
          item.installments.set(row.installmentNumber, installment);
        }
        if (row.paymentDate && row.paymentAmount !== null) {
          installment.paid += row.paymentAmount;
          installment.payments.push({ date: iso(row.paymentDate), amount: row.paymentAmount.toString() });
        }
      }
    }
    const today = new Date(jakartaToday() + "T00:00:00.000Z");
    const sixMonthsAgo = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 6, today.getUTCDate()));
    const contractsData = Array.from(contractsMap.values()).map((contract, index, all) => {
      const installments = Array.from(contract.installments.entries()).map(([number, item]) => ({
        installmentNumber: number,
        dueDate: item.dueDate,
        scheduledAmount: item.amount.toString(),
        paidAmount: item.paid.toString(),
        remainingAmount: (item.amount > item.paid ? item.amount - item.paid : 0n).toString(),
        overdueDays: item.paid >= item.amount || new Date(item.dueDate + "T00:00:00.000Z") >= today
          ? 0
          : Math.floor((today.getTime() - new Date(item.dueDate + "T00:00:00.000Z").getTime()) / 86_400_000),
        payments: item.payments,
      }));
      const previous = index > 0 ? all[index - 1] : null;
      const amount = contract.finalLoanAmount === null ? null : BigInt(contract.finalLoanAmount);
      const previousAmount = previous?.finalLoanAmount == null ? null : BigInt(previous.finalLoanAmount);
      return {
        id: contract.id, contractNumber: contract.contractNumber, bookingDate: contract.bookingDate,
        status: contract.status, closureSource: contract.closureSource, finalLoanAmount: contract.finalLoanAmount,
        previousContract: previous ? {
          id: previous.id, contractNumber: previous.contractNumber, bookingDate: previous.bookingDate,
          finalLoanAmount: previous.finalLoanAmount,
        } : null,
        amountDifferenceFromPrevious: amount === null || previousAmount === null ? null : (amount - previousAmount).toString(),
        installments,
      };
    });
    return context.json({
      success: true,
      data: {
        member,
        contracts: contractsData,
        historyAvailableFrom: contractsData[0]?.bookingDate ?? null,
        sixMonthHistoryComplete: contractsData.some((item) => new Date(item.bookingDate + "T00:00:00.000Z") <= sixMonthsAgo),
        limitation: "RO menampilkan fakta kontrak, pembayaran, dan tunggakan berdasarkan catatan yang tersedia; tidak menghasilkan skor atau klasifikasi.",
      },
    });
  }),
);

router.get("/reports/booking-quality/:contractId", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("contractId"));
    if (!id.success) return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID Kontrak tidak valid." } }, 422);
    const rows = await database.select({
      contractId: contracts.id,
      contractNumber: applicationDecisions.contractNumber,
      status: contracts.status,
      installmentNumber: installmentSchedules.installmentNumber,
      dueDate: installmentSchedules.dueDate,
      scheduledAmount: installmentSchedules.amount,
      paymentDate: payments.paymentDate,
      paymentAmount: payments.amount,
      paymentMethod: payments.paymentMethod,
    }).from(contracts)
      .innerJoin(applicationDecisions, eq(applicationDecisions.id, contracts.applicationDecisionId))
      .leftJoin(installmentSchedules, eq(installmentSchedules.contractId, contracts.id))
      .leftJoin(payments, eq(payments.installmentScheduleId, installmentSchedules.id))
      .where(eq(contracts.id, id.data))
      .orderBy(installmentSchedules.installmentNumber, payments.paymentDate);
    if (!rows.length) return context.json({ success: false, error: { code: "NOT_FOUND", message: "Kontrak tidak ditemukan." } }, 404);
    const firstThree = new Map<number, {
      dueDate: string; amount: bigint; paid: bigint; payments: Array<{ date: string; amount: string; method: string }>;
    }>();
    for (const row of rows) {
      if (row.installmentNumber === null || row.installmentNumber > 3 || !row.dueDate || row.scheduledAmount === null) continue;
      let item = firstThree.get(row.installmentNumber);
      if (!item) {
        item = { dueDate: iso(row.dueDate), amount: row.scheduledAmount, paid: 0n, payments: [] };
        firstThree.set(row.installmentNumber, item);
      }
      if (row.paymentDate && row.paymentAmount !== null && row.paymentMethod) {
        item.paid += row.paymentAmount;
        item.payments.push({ date: iso(row.paymentDate), amount: row.paymentAmount.toString(), method: row.paymentMethod });
      }
    }
    const today = new Date(jakartaToday() + "T00:00:00.000Z");
    const installments = [1, 2, 3].map((number) => {
      const item = firstThree.get(number);
      if (!item) return { installmentNumber: number, dataAvailable: false };
      const dueDate = new Date(item.dueDate + "T00:00:00.000Z");
      const paidOff = item.paid >= item.amount;
      const latestPaymentDate = item.payments.map((p) => p.date).sort().at(-1) ?? null;
      const completionDate = paidOff ? latestPaymentDate : null;
      const delayDays = completionDate
        ? Math.max(0, Math.floor((new Date(completionDate + "T00:00:00.000Z").getTime() - dueDate.getTime()) / 86_400_000))
        : today > dueDate ? Math.floor((today.getTime() - dueDate.getTime()) / 86_400_000) : 0;
      return {
        installmentNumber: number,
        dataAvailable: true,
        dueDate: item.dueDate,
        scheduledAmount: item.amount.toString(),
        paidAmount: item.paid.toString(),
        remainingAmount: (item.amount > item.paid ? item.amount - item.paid : 0n).toString(),
        paymentDates: item.payments.map((p) => p.date),
        payments: item.payments,
        paidOff,
        delayDays,
      };
    });
    return context.json({
      success: true,
      data: {
        contractId: id.data,
        contractNumber: rows[0].contractNumber,
        contractStatus: rows[0].status,
        firstThreeInstallments: installments,
        dataComplete: installments.every((item) => item.dataAvailable),
        limitation: "Laporan menampilkan fakta tiga angsuran pertama tanpa scoring, threshold, atau klasifikasi kualitas.",
      },
    });
  }),
);

export default router;
