# Development and Deployment

## Prerequisites

- Node.js 22 or a supported current LTS release.
- npm.
- Git.
- Cloudflare account for deployment.
- Neon account for database setup.

## Local setup

```bash
git clone https://github.com/danisyam095/workds-api.git
cd workds-api
npm install
cp .dev.vars.example .dev.vars
cp .env.example .env
npm run typecheck
npm run dev
```

The local Worker is available at http://localhost:8787. Check GET /health and GET /health/ready.

## Scripts

| Command | Purpose |
|---|---|
| npm run dev | Run local Worker |
| npm run typecheck | Run TypeScript checks |
| npm run build | Cloudflare Worker dry-run build |
| npm run db:check | Validate Drizzle migration chain |
| npm run db:generate | Generate schema migration |
| npm run db:migrate | Apply migrations (direct DATABASE_URL required) |
| npm run db:studio | Open Drizzle Studio |
| npm run deploy:dev | Deploy development Worker |
| npm run deploy:staging | Deploy staging Worker |
| npm run deploy:production | Deploy production Worker |

## Neon database

The Worker uses the Neon serverless driver over WebSockets with Drizzle ORM. The connection pool is created and closed within each request; do not move a WebSocket pool to module scope or reuse it between requests in Cloudflare Workers.

Use two local environment files:
- .dev.vars: runtime connection string for Wrangler, preferably the Neon pooled endpoint.
- .env: migration CLI connection string, use the Neon direct endpoint.

Both use the same variable name DATABASE_URL, but the values may differ by task. Never commit either file.

Before migration, verify the Neon project and branch in the Console. The db:migrate script rejects Neon pooled hostnames. Run migrations only against the intended development branch first. The checked-in baseline migration includes schema DDL, business triggers/functions, and the static document requirement configuration; it does not import operational rows.

## Better Auth

Local runtime values in .dev.vars:
- BETTER_AUTH_URL
- BETTER_AUTH_SECRET (minimum 32 characters)
- AUTH_TRUSTED_ORIGINS (comma-separated exact origins)

The auth route is mounted at /api/auth/*. Public sign-up is disabled. A controlled initial operator bootstrap is required after the database migration; do not enable public registration as a workaround.

## Cloudflare environments

| Environment | Worker name |
|---|---|
| Development | workds-api-dev |
| Staging | workds-api-staging |
| Production | workds-api |

Each environment must have isolated database credentials and server secrets. Never point staging or production at the development database.

## Secrets

Use local .dev.vars for local secrets and Wrangler secrets for deployed Workers. Never commit actual values.

Secret names:
- DATABASE_URL
- BETTER_AUTH_SECRET

Non-secret variables:
- CORS_ORIGINS
- AUTH_TRUSTED_ORIGINS
- BETTER_AUTH_URL
- APP_BASE_URL

## Deployment safety

- Run typecheck, migration checks, and build before deployment.
- Deploy development first.
- Verify health, readiness, authentication, and relevant smoke tests.
- Promote to staging only after development validation.
- Production deployment requires explicit release approval and verified environment secrets.
- Do not claim a Worker is deployed until deployment succeeds and its URL is tested.
