# Development and Deployment

## Prerequisites

- Node.js 22 or a supported current LTS release.
- npm.
- Git.
- Cloudflare account for deployment.
- Neon account when database work begins.

## Local setup

```bash
git clone https://github.com/danisyam095/workds-api.git
cd workds-api
npm install
cp .dev.vars.example .dev.vars
npm run typecheck
npm run dev
```

The local development server is configured for the development environment. Check `GET http://localhost:8787/health`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Run local Worker in development environment |
| `npm run typecheck` | Run TypeScript checks |
| `npm run build` | Cloudflare Worker dry-run build |
| `npm run deploy:dev` | Deploy development Worker |
| `npm run deploy:staging` | Deploy staging Worker |
| `npm run deploy:production` | Deploy production Worker |
| `npm run db:generate` | Generate Drizzle SQL migrations from schema |
| `npm run db:migrate` | Apply generated migrations using Drizzle Kit |
| `npm run db:studio` | Open Drizzle Studio |

## Cloudflare environments

| Environment | Worker name |
|---|---|
| Development | `workds-api-dev` |
| Staging | `workds-api-staging` |
| Production | `workds-api` |

Each environment must have isolated database credentials and server secrets. Never point staging or production at the development database.

## Database setup

The Worker uses the Neon serverless driver over WebSockets with Drizzle ORM. The connection pool is created and closed within each request; do not move a WebSocket pool to module scope or reuse it between requests in the Workers runtime.

For local Worker requests, set `DATABASE_URL` in the untracked `.dev.vars` file. For Drizzle Kit commands, put the migration connection string in a local `.env` file (Drizzle Kit loads it through dotenv). Prefer a Neon direct connection string for schema migrations; use an appropriately pooled runtime connection string for the Worker.

Example local files (replace placeholders locally; never commit real credentials):

```dotenv
# .dev.vars
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
```

```dotenv
# .env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
```

Run migrations only against the intended database branch. Confirm the database and branch in the Neon Console before running `npm run db:migrate`.

## Secrets

Use local `.dev.vars` for local Worker secrets and Wrangler secrets for deployed Workers. Never commit actual values.

Planned secret names (only add when their integrations are implemented):
- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `RESEND_API_KEY`

Planned non-secret variables:
- `CORS_ORIGINS`
- `APP_BASE_URL`
- `EMAIL_FROM`
- `EMAIL_REPLY_TO`

## Deployment safety

- Run typecheck and build before deployment.
- Deploy development first.
- Verify health and relevant smoke tests.
- Promote to staging only after development validation.
- Production deployment requires an explicit release decision and verified environment secrets.
- Do not claim a Worker is deployed until the deployment command succeeds and its URL is tested.

## Free-tier policy

Prefer free tiers during development, but verify current provider limits and account eligibility before relying on them. Do not weaken privacy, authentication, backups, or document access controls to remain within a free quota. Production use must be evaluated separately from a development prototype.
