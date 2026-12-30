import type { Context } from "hono";
import { createAuth } from "../auth";
import type { Bindings } from "../env";

type AppContext = Context<{ Bindings: Bindings }>;
type AuthInstance = ReturnType<typeof createAuth>["auth"];

export type RequestDatabase = ReturnType<typeof createAuth>["db"];
export type CurrentSession = NonNullable<
  Awaited<ReturnType<AuthInstance["api"]["getSession"]>>
>;

export async function withOperator(
  context: AppContext,
  operation: (database: RequestDatabase, session: CurrentSession) => Promise<Response>,
): Promise<Response> {
  const { auth, db, pool } = createAuth(context.env);

  try {
    const session = await auth.api.getSession({
      headers: context.req.raw.headers,
    });

    if (!session) {
      return context.json(
        {
          success: false,
          error: {
            code: "UNAUTHENTICATED",
            message: "Silakan masuk kembali untuk melanjutkan.",
          },
        },
        401,
      );
    }

    return await operation(db, session);
  } finally {
    await pool.end();
  }
}
