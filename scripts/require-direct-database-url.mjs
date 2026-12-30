import "dotenv/config";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required for database migrations.");
}

let hostname;
try {
  hostname = new URL(connectionString).hostname;
} catch {
  throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
}

if (hostname.includes("-pooler")) {
  throw new Error(
    "Migration commands require the Neon direct endpoint, not a pooled endpoint. Set DATABASE_URL to the direct connection string for this command.",
  );
}
