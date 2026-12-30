import { Hono } from "hono";
import { and, count, desc, eq, exists, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { followUps, prospects } from "../../db/schema";
import type { Bindings } from "../../env";
import { withOperator } from "../../http/with-operator";

const router = new Hono<{ Bindings: Bindings }>();

const prospectStatuses = [
  "ACTIVE",
  "READY_FOR_APPLICATION",
  "AWAITING_DECISION",
  "COMPLETED",
  "CANCELED",
] as const;

const followUpMethods = ["CHAT", "PHONE", "VISIT"] as const;
const followUpOutcomes = [
  "INTERESTED",
  "READY_TO_APPLY",
  "NOT_INTERESTED",
  "CONSIDERING",
  "NEGOTIATING",
  "UNREACHABLE",
  "CANCELED",
] as const;

function normalizeIndonesianPhone(value: string): string {
  const compact = value.replace(/[\s().-]/g, "");
  if (compact.startsWith("+62")) return compact;
  if (compact.startsWith("62")) return `+${compact}`;
  if (compact.startsWith("0")) return `+62${compact.slice(1)}`;
  if (compact.startsWith("8")) return `+62${compact}`;
  return compact;
}

const phoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .transform(normalizeIndonesianPhone)
  .pipe(z.string().regex(/^\+62[1-9][0-9]{0,12}$/, "Nomor telepon harus menggunakan format Indonesia."));

const moneySchema = z
  .union([
    z.string().regex(/^\d+$/).transform((value) => BigInt(value)),
    z.number().int().nonnegative().safe().transform((value) => BigInt(value)),
  ])
  .nullable()
  .optional();

const createProspectSchema = z.object({
  name: z.string().trim().min(1).max(150).transform((value) => value.replace(/\s+/g, " ")),
  phoneNumber: phoneSchema,
  address: z.string().trim().max(500).nullable().optional(),
  unitDescription: z.string().trim().max(150).nullable().optional(),
  plannedLoanAmount: moneySchema,
  notes: z.string().trim().max(2000).nullable().optional(),
}).strict();

const updateProspectSchema = createProspectSchema.partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  "Minimal satu field harus diubah.",
);

const listQuerySchema = z.object({
  status: z.enum(prospectStatuses).default("ACTIVE"),
  q: z.string().trim().max(100).optional(),
  unit: z.string().trim().max(150).optional(),
  method: z.enum(followUpMethods).optional(),
  outcome: z.enum(followUpOutcomes).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().refine((value) => [20, 50, 100].includes(value)).default(20),
});

function jakartaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function toDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function toDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function serializeProspect(row: typeof prospects.$inferSelect) {
  return {
    ...row,
    plannedLoanAmount: row.plannedLoanAmount?.toString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "23505";
}

function validationError(context: Parameters<typeof withOperator>[0], issues: unknown) {
  return context.json(
    {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: issues,
      },
    },
    422,
  );
}

router.get("/prospects", async (context) =>
  withOperator(context, async (database) => {
    const parsed = listQuerySchema.safeParse(context.req.query());
    if (!parsed.success) return validationError(context, parsed.error.issues);

    const query = parsed.data;
    const baseConditions = [eq(prospects.status, query.status)];

    if (query.q) {
      const search = `%${query.q}%`;
      baseConditions.push(or(ilike(prospects.name, search), ilike(prospects.phoneNumber, search))!);
    }

    const conditions = [...baseConditions];

    if (query.unit) {
      conditions.push(ilike(prospects.unitDescription, `%${query.unit}%`));
    }

    if (query.method || query.outcome) {
      const followUpConditions = [eq(followUps.prospectId, prospects.id)];
      if (query.method) followUpConditions.push(eq(followUps.method, query.method));
      if (query.outcome) followUpConditions.push(eq(followUps.outcome, query.outcome));
      conditions.push(
        exists(
          database
            .select({ id: followUps.id })
            .from(followUps)
            .where(and(...followUpConditions))
            .limit(1),
        ),
      );
    }

    const [rows, totalRows] = await Promise.all([
      database
        .select()
        .from(prospects)
        .where(and(...conditions))
        .orderBy(desc(prospects.createdAt), desc(prospects.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      database
        .select({ total: count() })
        .from(prospects)
        .where(and(...baseConditions)),
    ]);

    const total = totalRows[0]?.total ?? 0;
    return context.json({
      success: true,
      data: rows.map(serializeProspect),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    });
  }),
);

router.post("/prospects", async (context) =>
  withOperator(context, async (database) => {
    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return validationError(context, [{ message: "Body harus berupa JSON yang valid." }]);
    }

    const parsed = createProspectSchema.safeParse(body);
    if (!parsed.success) return validationError(context, parsed.error.issues);

    try {
      const [created] = await database
        .insert(prospects)
        .values({
          name: parsed.data.name,
          phoneNumber: parsed.data.phoneNumber,
          address: parsed.data.address || null,
          unitDescription: parsed.data.unitDescription || null,
          plannedLoanAmount: parsed.data.plannedLoanAmount ?? null,
          notes: parsed.data.notes || null,
        })
        .returning();

      return context.json(
        { success: true, data: serializeProspect(created) },
        201,
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        return context.json(
          {
            success: false,
            error: {
              code: "ACTIVE_PHONE_CONFLICT",
              message: "Nomor telepon sudah digunakan oleh Proyeksi yang masih aktif.",
            },
          },
          409,
        );
      }
      throw error;
    }
  }),
);

router.get("/prospects/:id", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return validationError(context, id.error.issues);

    const [prospect] = await database
      .select()
      .from(prospects)
      .where(eq(prospects.id, id.data))
      .limit(1);

    if (!prospect) {
      return context.json(
        { success: false, error: { code: "NOT_FOUND", message: "Proyeksi tidak ditemukan." } },
        404,
      );
    }

    const timeline = await database
      .select()
      .from(followUps)
      .where(eq(followUps.prospectId, id.data))
      .orderBy(desc(followUps.createdAt), desc(followUps.id));

    return context.json({
      success: true,
      data: {
        ...serializeProspect(prospect),
        followUps: timeline.map((item) => ({
          ...item,
          followUpDate: toDateOnly(item.followUpDate),
          nextFollowUpDate: item.nextFollowUpDate ? toDateOnly(item.nextFollowUpDate) : null,
          createdAt: item.createdAt.toISOString(),
        })),
      },
    });
  }),
);

router.patch("/prospects/:id", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return validationError(context, id.error.issues);

    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return validationError(context, [{ message: "Body harus berupa JSON yang valid." }]);
    }

    const parsed = updateProspectSchema.safeParse(body);
    if (!parsed.success) return validationError(context, parsed.error.issues);

    try {
      const updated = await database.transaction(async (transaction) => {
        const [current] = await transaction
          .select()
          .from(prospects)
          .where(eq(prospects.id, id.data))
          .for("update");

        if (!current) return { kind: "not_found" as const };
        if (current.status !== "ACTIVE" && current.status !== "READY_FOR_APPLICATION") {
          return { kind: "terminal" as const };
        }

        const [row] = await transaction
          .update(prospects)
          .set({
            ...parsed.data,
            updatedAt: new Date(),
          })
          .where(eq(prospects.id, id.data))
          .returning();

        return { kind: "updated" as const, row };
      });

      if (updated.kind === "not_found") {
        return context.json(
          { success: false, error: { code: "NOT_FOUND", message: "Proyeksi tidak ditemukan." } },
          404,
        );
      }
      if (updated.kind === "terminal") {
        return context.json(
          { success: false, error: { code: "PROSPECT_TERMINAL", message: "Proyeksi terminal tidak dapat diubah." } },
          409,
        );
      }

      return context.json({ success: true, data: serializeProspect(updated.row) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return context.json(
          {
            success: false,
            error: {
              code: "ACTIVE_PHONE_CONFLICT",
              message: "Nomor telepon sudah digunakan oleh Proyeksi yang masih aktif.",
            },
          },
          409,
        );
      }
      throw error;
    }
  }),
);

const followUpSchema = z.object({
  followUpDate: z.string().optional(),
  method: z.enum(followUpMethods),
  outcome: z.enum(followUpOutcomes),
  nextFollowUpDate: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
}).strict();

router.post("/prospects/:id/follow-ups", async (context) =>
  withOperator(context, async (database) => {
    const id = z.string().uuid().safeParse(context.req.param("id"));
    if (!id.success) return validationError(context, id.error.issues);

    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return validationError(context, [{ message: "Body harus berupa JSON yang valid." }]);
    }

    const parsed = followUpSchema.safeParse(body);
    if (!parsed.success) return validationError(context, parsed.error.issues);

    const today = jakartaToday();
    const followUpDate = parsed.data.followUpDate ?? today;
    const nextFollowUpDate = parsed.data.nextFollowUpDate ?? null;

    if (!isValidDateOnly(followUpDate) || followUpDate > today) {
      return validationError(context, [{ message: "Tanggal Follow-up wajib valid dan tidak boleh di masa depan." }]);
    }
    if (nextFollowUpDate !== null &&
      (!isValidDateOnly(nextFollowUpDate) || nextFollowUpDate < today)) {
      return validationError(context, [{ message: "Jadwal Follow-up berikutnya harus hari ini atau tanggal mendatang." }]);
    }

    const result = await database.transaction(async (transaction) => {
      const [prospect] = await transaction
        .select()
        .from(prospects)
        .where(eq(prospects.id, id.data))
        .for("update");

      if (!prospect) return { kind: "not_found" as const };
      if (prospect.status !== "ACTIVE" && prospect.status !== "READY_FOR_APPLICATION") {
        return { kind: "terminal" as const };
      }

      const [created] = await transaction
        .insert(followUps)
        .values({
          prospectId: id.data,
          followUpDate: toDate(followUpDate),
          method: parsed.data.method,
          outcome: parsed.data.outcome,
          nextFollowUpDate: nextFollowUpDate ? toDate(nextFollowUpDate) : null,
          notes: parsed.data.notes || null,
        })
        .returning();

      let nextStatus: typeof prospects.$inferSelect.status = prospect.status;
      if (parsed.data.outcome === "READY_TO_APPLY") {
        nextStatus = "READY_FOR_APPLICATION";
      } else if (
        prospect.status === "READY_FOR_APPLICATION" &&
        ["NOT_INTERESTED", "CONSIDERING", "NEGOTIATING"].includes(parsed.data.outcome)
      ) {
        nextStatus = "ACTIVE";
      } else if (parsed.data.outcome === "CANCELED") {
        nextStatus = "CANCELED";
      }

      if (nextStatus !== prospect.status) {
        await transaction
          .update(prospects)
          .set({ status: nextStatus, updatedAt: new Date() })
          .where(eq(prospects.id, id.data));
      }

      return { kind: "created" as const, followUp: created, status: nextStatus };
    });

    if (result.kind === "not_found") {
      return context.json(
        { success: false, error: { code: "NOT_FOUND", message: "Proyeksi tidak ditemukan." } },
        404,
      );
    }
    if (result.kind === "terminal") {
      return context.json(
        { success: false, error: { code: "PROSPECT_TERMINAL", message: "Follow-up hanya dapat ditambahkan pada Proyeksi aktif." } },
        409,
      );
    }

    return context.json({
      success: true,
      data: {
        id: result.followUp.id,
        prospectId: result.followUp.prospectId,
        followUpDate: toDateOnly(result.followUp.followUpDate),
        method: result.followUp.method,
        outcome: result.followUp.outcome,
        nextFollowUpDate: result.followUp.nextFollowUpDate
          ? toDateOnly(result.followUp.nextFollowUpDate)
          : null,
        notes: result.followUp.notes,
        createdAt: result.followUp.createdAt.toISOString(),
        prospectStatus: result.status,
      },
    }, 201);
  }),
);

export default router;
