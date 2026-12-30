import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";
import { sql } from "drizzle-orm";
import { createDb } from "../db";
import { createAuthId } from "../db/id";
import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "../db/schema";
import type { Bindings } from "../env";

function createDatabaseRateLimitStorage(database: ReturnType<typeof createDb>["db"]) {
  return {
    consume: async (key: string, rule: { window: number; max: number }) => {
      const now = Date.now();
      const windowStart = now - rule.window * 1000;

      const [entry] = await database
        .insert(rateLimits)
        .values({ id: createAuthId(), key, count: 1, lastRequest: now })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            count: sql<number>`CASE
              WHEN ${rateLimits.lastRequest} <= ${windowStart} THEN 1
              WHEN ${rateLimits.count} <= ${rule.max} THEN ${rateLimits.count} + 1
              ELSE ${rateLimits.count}
            END`,
            lastRequest: sql<number>`CASE
              WHEN ${rateLimits.lastRequest} <= ${windowStart} THEN ${now}
              WHEN ${rateLimits.count} < ${rule.max} THEN ${now}
              ELSE ${rateLimits.lastRequest}
            END`,
          },
        })
        .returning({ count: rateLimits.count, lastRequest: rateLimits.lastRequest });

      if (!entry) throw new Error("RATE_LIMIT_STORAGE_UPDATE_FAILED");

      const allowed = entry.count <= rule.max;
      return {
        allowed,
        retryAfter: allowed
          ? null
          : Math.max(1, Math.ceil((entry.lastRequest + rule.window * 1000 - Date.now()) / 1000)),
      };
    },
  };
}

export function createAuth(env: Bindings) {
  if (!env.BETTER_AUTH_URL) {
    throw new Error("BETTER_AUTH_URL is not configured.");
  }
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
  }

  const { db, pool } = createDb(env);
  const trustedOrigins = (env.AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const auth = betterAuth({
    appName: "Workds",
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
        rateLimit: rateLimits,
      },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
    },
    session: {
      expiresIn: 7 * 24 * 60 * 60,
      updateAge: 24 * 60 * 60,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      customStorage: createDatabaseRateLimitStorage(db),
    },
    advanced: {
      disableCSRFCheck: false,
      disableOriginCheck: false,
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
      database: {
        generateId: () => createAuthId(),
      },
    },
    plugins: [bearer()],
  });

  return { auth, db, pool };
}
