import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { createDb } from "./db";
import { createAuth } from "./auth";
import prospectsRoutes from "./routes/prospects";
import membersRoutes from "./routes/members";
import guarantorsRoutes from "./routes/guarantors";
import partnersRoutes from "./routes/partners";
import vehiclesRoutes from "./routes/vehicles";
import applicationDecisionsRoutes from "./routes/application-decisions";
import applicationsRoutes from "./routes/applications";
import contractsRoutes from "./routes/contracts";
import paymentsRoutes from "./routes/payments";
import targetsCalendarRoutes from "./routes/targets-calendar";
import reportsRoutes from "./routes/reports";
import documentsRoutes from "./routes/documents";
import { cors } from "hono/cors";
import type { Bindings } from "./env";

const app = new Hono<{ Bindings: Bindings }>();

app.use(
  "*",
  cors({
    origin: (origin, context) => {
      const configuredOrigins = context.env.CORS_ORIGINS ?? "";
      const allowedOrigins = configuredOrigins
        .split(",")
        .map((value: string) => value.trim())
        .filter(Boolean);

      return allowedOrigins.includes(origin) ? origin : undefined;
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    exposeHeaders: ["set-auth-token"],
    maxAge: 600,
  }),
);

app.get("/api/v1/me", async (context) => {
  const { auth, pool } = createAuth(context.env);
  try {
    const current = await auth.api.getSession({
      headers: context.req.raw.headers,
    });

    if (!current) {
      return context.json(
        {
          success: false,
          error: {
            code: "UNAUTHENTICATED",
            message: "Sesi tidak valid atau sudah berakhir.",
          },
        },
        401,
      );
    }

    return context.json({
      success: true,
      data: {
        user: {
          id: current.user.id,
          name: current.user.name,
          email: current.user.email,
          emailVerified: current.user.emailVerified,
        },
        session: {
          expiresAt: current.session.expiresAt,
        },
      },
    });
  } finally {
    await pool.end();
  }
});

app.on(["GET", "POST"], "/api/auth/*", async (context) => {
  const { auth, pool } = createAuth(context.env);
  try {
    return await auth.handler(context.req.raw);
  } finally {
    await pool.end();
  }
});

app.get("/", (context) =>
  context.json({
    service: "workds-api",
    version: "v1",
    status: "running",
  }),
);

app.get("/health/ready", async (context) => {
  let pool: ReturnType<typeof createDb>["pool"] | undefined;

  try {
    const connection = createDb(context.env);
    pool = connection.pool;
    await connection.db.execute(sql`select 1`);

    return context.json({
      success: true,
      data: {
        status: "ready",
        database: "connected",
      },
    });
  } catch {
    return context.json(
      {
        success: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Database belum tersedia atau belum dikonfigurasi.",
        },
      },
      503,
    );
  } finally {
    if (pool) {
      await pool.end();
    }
  }
});

app.get("/health", (context) =>
  context.json({
    success: true,
    data: {
      status: "ok",
      service: "workds-api",
      environment: context.env.ENVIRONMENT ?? "local",
    },
  }),
);

app.route("/api/v1", prospectsRoutes);
app.route("/api/v1", membersRoutes);
app.route("/api/v1", guarantorsRoutes);
app.route("/api/v1", partnersRoutes);
app.route("/api/v1", vehiclesRoutes);
app.route("/api/v1", applicationsRoutes);
app.route("/api/v1", applicationDecisionsRoutes);
app.route("/api/v1", contractsRoutes);
app.route("/api/v1", paymentsRoutes);
app.route("/api/v1", targetsCalendarRoutes);
app.route("/api/v1", reportsRoutes);
app.route("/api/v1", documentsRoutes);

app.notFound((context) =>
  context.json(
    {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Endpoint tidak ditemukan.",
      },
    },
    404,
  ),
);

app.onError((error, context) => {
  console.error("Unhandled API error", {
    name: error.name,
    path: context.req.path,
    method: context.req.method,
  });

  return context.json(
    {
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Terjadi kesalahan pada server.",
      },
    },
    500,
  );
});

export default app;
