import "dotenv/config";
import { createAuth } from "../src/auth";
import type { Bindings } from "../src/env";

const env = process.env as Bindings & NodeJS.ProcessEnv;
const email = env.ADMIN_USER_EMAIL?.trim().toLowerCase();
const name = env.ADMIN_USER_NAME?.trim();
const password = env.ADMIN_USER_PASSWORD;

if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
if (!email || !name || !password) {
  throw new Error("ADMIN_USER_EMAIL, ADMIN_USER_NAME, and ADMIN_USER_PASSWORD are required.");
}
if (password.length < 8 || password.length > 128) {
  throw new Error("ADMIN_USER_PASSWORD must be between 8 and 128 characters.");
}

const hostname = new URL(env.DATABASE_URL).hostname;
if (hostname.includes("-pooler")) {
  throw new Error("Operator bootstrap requires a Neon direct endpoint, not a pooled endpoint.");
}

const { auth, pool } = createAuth(env);
let lockAcquired = false;

try {
  await pool.query("SELECT pg_advisory_lock(42061, 1)");
  lockAcquired = true;

  const existing = await pool.query<{
    id: string;
    credential_count: number;
    has_password: boolean | null;
  }>(
    `SELECT u.id,
      COUNT(a.id) FILTER (WHERE a.provider_id = 'credential')::int AS credential_count,
      BOOL_OR(a.password IS NOT NULL AND a.password <> '') FILTER (
        WHERE a.provider_id = 'credential'
      ) AS has_password
    FROM users u
    LEFT JOIN accounts a ON a.user_id = u.id
    WHERE lower(trim(u.email)) = $1
    GROUP BY u.id`,
    [email],
  );

  const total = await pool.query<{ count: number }>(
    "SELECT COUNT(*)::int AS count FROM users",
  );

  if (existing.rows.length === 1) {
    const row = existing.rows[0];
    if (row.credential_count === 1 && row.has_password === true) {
      console.info("Operator account is already provisioned; no changes made.");
      process.exitCode = 0;
    } else {
      throw new Error("An account with this email exists but is not a valid credential account. Manual review is required.");
    }
  } else if (existing.rows.length > 1) {
    throw new Error("Multiple accounts matched the bootstrap email. Manual review is required.");
  } else if (total.rows[0]?.count !== 0) {
    throw new Error("The users table is not empty. Bootstrap refuses to create another operator.");
  } else {
    const context = await auth.$context;
    const id = context.generateId({ model: "user" });
    if (typeof id !== "string") throw new Error("OPERATOR_ID_GENERATION_FAILED");

    const passwordHash = await context.password.hash(password);
    await context.internalAdapter.createOAuthUser(
      { id, name, email, emailVerified: false, image: null },
      { accountId: id, providerId: "credential", password: passwordHash },
    );
    console.info("Initial operator account provisioned.");
  }
} finally {
  if (lockAcquired) {
    await pool.query("SELECT pg_advisory_unlock(42061, 1)");
  }
  await pool.end();
}
