import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import type { Bindings } from "../env";

/**
 * Create a request-scoped Neon WebSocket pool.
 * Always call pool.end() in a finally block after the request's DB work.
 * Cloudflare Workers must not reuse WebSocket pools across requests.
 */
export function createDb(env: Bindings) {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 1,
  });

  const db = drizzle({ client: pool, schema });
  return { db, pool };
}
