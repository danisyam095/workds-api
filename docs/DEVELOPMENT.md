# Development and Deployment

## Environment topology

| Environment | Runtime | Database | Cloudflare |
|---|---|---|---|
| Development | Local Wrangler | Neon Development | No Worker deployment |
| Staging | Cloudflare Worker `workds-api-staging` | Neon Staging | Dedicated Staging account |
| Production | Cloudflare Worker `workds-api` | Neon Production | Dedicated Production account |

Staging and Production are isolated in separate Cloudflare accounts. Each account owns its Worker and R2 bucket. Their GitHub Actions credentials must be configured independently in the matching GitHub Environment.

## Local setup

```bash
git clone https://github.com/danisyam095/workds-api.git
cd workds-api
npm ci
cp .dev.vars.example .dev.vars
cp .env.example .env
npm run typecheck
npm test
npm run dev
```

The local Worker runs at http://localhost:8787. Check `GET /health` and `GET /health/ready`. The default Wrangler configuration is Development; do not pass `--env staging` or `--env production` for local work.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Run local Development Worker |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run runtime smoke tests |
| `npm run build` | Cloudflare Worker dry-run build |
| `npm run db:check` | Validate Drizzle migration chain |
| `npm run db:generate` | Generate schema migration |
| `npm run db:migrate` | Apply migrations (direct DATABASE_URL required) |
| `npm run db:studio` | Open Drizzle Studio |
| `npm run auth:bootstrap` | Provision the first operator account (one time) |
| `npm run documents:seed-requirements` | Seed and verify the 34 document slots |

There is no Development deploy command. Staging and Production deploy only through the manual GitHub Actions workflow.

## Neon database

The Worker uses the Neon serverless driver over WebSockets with Drizzle ORM. Use the Neon pooled endpoint for runtime in `.dev.vars`; use the direct endpoint in `.env` for migration and bootstrap. Both files are local and must never be committed.

Before migration, verify the Neon project and branch. The baseline migrations and 34 document requirement slots have already been applied to the isolated Development, Staging, and Production databases. Do not point one environment at another environment's database.

## Better Auth

Local runtime values in `.dev.vars`:
- `BETTER_AUTH_URL=http://localhost:8787`
- `BETTER_AUTH_SECRET` (unique random value, minimum 32 characters)
- `AUTH_TRUSTED_ORIGINS` (comma-separated exact origins)
- `DATABASE_URL` (Neon Development pooled endpoint)

The auth route is mounted at `/api/auth/*`. Public sign-up is disabled. After applying migrations, set `ADMIN_USER_EMAIL`, `ADMIN_USER_NAME`, and `ADMIN_USER_PASSWORD` in the local `.env` file and run `npm run auth:bootstrap` once against Neon Development using the direct endpoint. The script refuses to add an account if users already exist. Remove the temporary password from `.env` after bootstrap.

## Runtime secrets

Local Development secrets are stored in the untracked `.dev.vars`. Staging and Production secrets are configured as GitHub Environment secrets and pushed to their respective Worker during deployment.

Required secrets per environment:
- `DATABASE_URL`: Neon pooled connection string for that environment.
- `BETTER_AUTH_SECRET`: unique stable random secret (do not reuse across environments).
- `R2_ACCOUNT_ID`: Cloudflare account ID used by the R2 S3 API.
- `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`: R2 credentials scoped to that environment's bucket.
- `DOCUMENT_CLEANUP_SECRET`: unique random cleanup endpoint secret.

## GitHub Actions deployment

The manual workflow accepts only `staging` or `production`. Configure two GitHub Environments with the exact names `staging` and `production`.

Required **Environment secrets** in each:
- `CLOUDFLARE_API_TOKEN`: token for that environment's Cloudflare account, with permission to edit Workers and configure Worker secrets.
- `CLOUDFLARE_ACCOUNT_ID`: that Cloudflare account ID.
- `DATABASE_URL`: matching Neon pooled connection string.
- `BETTER_AUTH_SECRET`: unique per environment.
- `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: credentials from that account's R2 bucket.
- `DOCUMENT_CLEANUP_SECRET`: unique per environment.

Required **Environment variables** in each:
- `R2_ACCOUNT_ID`: same Cloudflare account ID used by the Worker R2 signer.
- `WORKER_BASE_URL`: full HTTPS URL of the deployed Worker, used for smoke tests.

The workflow runs typecheck, tests, migration consistency, and build before deploying. It then sets runtime secrets and tests `/health` and `/health/ready`. Add required reviewers to the Production GitHub Environment.

Create the R2 bucket `workds-api-files-staging` in the Staging Cloudflare account and `workds-api-files-production` in the Production Cloudflare account before deployment. The R2 binding in Wrangler must match the bucket name in its account. Set bucket CORS to the actual client origins before browser uploads are enabled.

Do not claim an environment is live until its Worker deployment and live health/readiness checks succeed.
