import { Hono } from "hono";
import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { holidays, monthlyTargets } from "../../db/schema";
import type { Bindings } from "../../env";
import { createUuidV7 } from "../../db/id";
import { withOperator } from "../../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();
const money = z.union([
  z.string().regex(/^(0|[1-9]\d{0,18})$/).transform((value) => BigInt(value)),
  z.number().int().nonnegative().safe().transform((value) => BigInt(value)),
]).refine((value) => value <= 9_223_372_036_854_775_807n);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(value + "T00:00:00.000Z"));

function validation(context: Parameters<typeof withOperator>[0], issues: unknown) {
  return context.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Parameter atau data tidak valid.", details: issues } }, 422);
}

router.get("/targets/monthly", async (context) =>
  withOperator(context, async (database) => {
    const parsed = z.object({
      year: z.coerce.number().int().min(1).max(9999),
      month: z.coerce.number().int().min(1).max(12),
    }).safeParse(context.req.query());
    if (!parsed.success) return validation(context, parsed.error.issues);
    const [row] = await database.select().from(monthlyTargets).where(and(
      eq(monthlyTargets.year, parsed.data.year),
      eq(monthlyTargets.month, parsed.data.month),
    )).limit(1);
    return context.json({
      success: true,
      data: row ? { ...row, targetAmount: row.targetAmount.toString() } : null,
    });
  }),
);

router.put("/targets/monthly", async (context) =>
  withOperator(context, async (database) => {
    let body: unknown;
    try { body = await context.req.json(); } catch { return validation(context, [{ message: "Body harus JSON." }]); }
    const parsed = z.object({
      year: z.number().int().min(1).max(9999),
      month: z.number().int().min(1).max(12),
      targetAmount: money,
    }).strict().safeParse(body);
    if (!parsed.success) return validation(context, parsed.error.issues);
    const [row] = await database.insert(monthlyTargets).values({
      id: createUuidV7(),
      year: parsed.data.year,
      month: parsed.data.month,
      targetAmount: parsed.data.targetAmount,
    }).onConflictDoUpdate({
      target: [monthlyTargets.year, monthlyTargets.month],
      set: { targetAmount: parsed.data.targetAmount, updatedAt: new Date() },
    }).returning();
    return context.json({ success: true, data: { ...row, targetAmount: row.targetAmount.toString() } });
  }),
);

router.get("/holidays", async (context) =>
  withOperator(context, async (database) => {
    const parsed = z.object({
      from: dateOnly.optional(),
      to: dateOnly.optional(),
    }).safeParse(context.req.query());
    if (!parsed.success) return validation(context, parsed.error.issues);
    if (parsed.data.from && parsed.data.to && parsed.data.from > parsed.data.to) {
      return validation(context, [{ message: "Tanggal awal harus sebelum tanggal akhir." }]);
    }
    const conditions = [];
    if (parsed.data.from) conditions.push(gte(holidays.date, parsed.data.from));
    if (parsed.data.to) conditions.push(lte(holidays.date, parsed.data.to));
    const rows = await database.select().from(holidays)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(holidays.date);
    return context.json({ success: true, data: rows.map((row) => ({
      id: row.id, date: row.date.toISOString().slice(0, 10),
    })) });
  }),
);

router.post("/holidays", async (context) =>
  withOperator(context, async (database) => {
    let body: unknown;
    try { body = await context.req.json(); } catch { return validation(context, [{ message: "Body harus JSON." }]); }
    const parsed = z.object({ date: dateOnly }).strict().safeParse(body);
    if (!parsed.success) return validation(context, parsed.error.issues);
    const [row] = await database.insert(holidays).values({
      id: createUuidV7(), date: parsed.data.date,
    }).onConflictDoNothing({ target: holidays.date }).returning();
    if (!row) return context.json({
      success: false, error: { code: "HOLIDAY_ALREADY_EXISTS", message: "Tanggal tersebut sudah terdaftar sebagai hari libur." },
    }, 409);
    return context.json({ success: true, data: { id: row.id, date: row.date.toISOString().slice(0, 10) } }, 201);
  }),
);

router.delete("/holidays/:id", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return validation(context, id.error.issues);
    const [row] = await database.delete(holidays).where(eq(holidays.id, id.data)).returning({ id: holidays.id });
    if (!row) return context.json({ success: false, error: { code: "NOT_FOUND", message: "Hari libur tidak ditemukan." } }, 404);
    return context.json({ success: true, data: { id: row.id } });
  }),
);

export default router;
