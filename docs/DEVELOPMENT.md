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
| npm run auth:bootstrap | Provision the first operator account (one time) |
| npm run documents:seed-requirements | Seed and verify the 34 document slots on the selected database |
| npm run deploy:dev | Deploy development Worker |
| npm run deploy:staging | Deploy staging Worker |
| npm run deploy:production | Deploy production Worker |

## Neon database

The Worker uses the Neon serverless driver over WebSockets with Drizzle ORM. The connection pool is created and closed within each request; do not move a WebSocket pool to module scope or reuse it between requests in Cloudflare Workers.

Use two local environment files:
- .dev.vars: runtime connection string for Wrangler, preferably the Neon pooled endpoint.
- .env: migration CLI connection string, use the Neon direct endpoint.

Both use the same variable name DATABASE_URL, but the values may differ by task. Never commit either file.

Before migration, verify the Neon project and branch in the Console. The db:migrate script rejects Neon pooled hostnames. Run migrations only against the intended development branch first. The baseline migration creates schema DDL, business triggers/functions, and inserts the 34 approved static document requirement slots (11 required and 23 optional); it does not import operational rows. `npm run documents:seed-requirements` is an idempotent repair/verification command if slot configuration needs to be restored.

## Better Auth

Local runtime values in .dev.vars:
- BETTER_AUTH_URL
- BETTER_AUTH_SECRET (minimum 32 characters)
- AUTH_TRUSTED_ORIGINS (comma-separated exact origins)

The auth route is mounted at /api/auth/*. Public sign-up is disabled. After applying migrations, set ADMIN_USER_EMAIL, ADMIN_USER_NAME, and ADMIN_USER_PASSWORD in the local .env file and run npm run auth:bootstrap once. The script requires a direct Neon endpoint, takes an advisory lock, refuses to add an account if users already exist, and does not expose a public registration route. Remove the temporary password from .env after bootstrap.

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
- R2_ACCESS_KEY_ID
- R2_SECRET_ACCESS_KEY
- DOCUMENT_CLEANUP_SECRET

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


## GitHub Actions deployment

The `.github/workflows/deploy.yml` workflow is manual-only. Select one environment in Actions → Deploy Worker → Run workflow. It validates TypeScript, Drizzle migration consistency, and the Worker build before deployment, configures runtime secrets, then checks `/health` and `/health/ready`.

Configure these repository secrets:
- `CLOUDFLARE_API_TOKEN`: token with permission to edit Workers scripts for the account.
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID.

Configure these secrets separately in each GitHub environment (`development`, `staging`, and `production`):
- `DATABASE_URL`: that environment's Neon pooled connection string for database `workds_api`.
- `BETTER_AUTH_SECRET`: a unique, stable random secret of at least 32 characters. Do not reuse it across environments.
- `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`: R2 S3 credentials scoped to that environment's bucket only. Create a separate R2 API token for each bucket with object read/write permissions.
- `DOCUMENT_CLEANUP_SECRET`: a unique random secret used by the daily Worker cleanup invocation. Generate with `openssl rand -base64 32`.

Generate each Better Auth secret locally with `openssl rand -base64 32`. Never paste credentials into issues, pull requests, chat, or committed files. For production, configure GitHub Environment required reviewers before running the workflow.

The current Workers.dev URLs are:
- Development: https://workds-api-dev.workds00.workers.dev
- Staging: https://workds-api-staging.workds00.workers.dev
- Production: https://workds-api.workds00.workers.dev

R2 buckets `workds-api-files-dev`, `workds-api-files-staging`, and `workds-api-files-production` have been created in the Cloudflare account. Wrangler config binds the corresponding bucket per environment. Development R2 CORS allows `http://localhost:5173`; Staging and Production CORS are intentionally unset until the actual client origins are known. No R2 access keys are stored in the repository. The migration baseline has already seeded 34 requirement rows in each of Development, Staging, and Production.

The deploy workflow does not create the initial operator account. After Development is deployed, run the one-time bootstrap locally using the Neon direct connection string and the `ADMIN_USER_EMAIL`, `ADMIN_USER_NAME`, and `ADMIN_USER_PASSWORD` values described above. Do not put the direct connection string in the Worker runtime secret.
