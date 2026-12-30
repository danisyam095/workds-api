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

## Cloudflare environments

| Environment | Worker name |
|---|---|
| Development | `workds-api-dev` |
| Staging | `workds-api-staging` |
| Production | `workds-api` |

Each environment must have isolated database credentials and server secrets. Never point staging or production at the development database.

## Secrets

Use local `.dev.vars` for local secrets and Wrangler secrets for deployed Workers. Never commit actual values.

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
