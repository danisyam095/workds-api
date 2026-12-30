import { Hono } from "hono";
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
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 600,
  }),
);

app.get("/", (context) =>
  context.json({
    service: "workds-api",
    version: "v1",
    status: "running",
  }),
);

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
    message: error.message,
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
