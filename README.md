# workds-api

REST API for the Workds application, designed for Web, Android, and Desktop clients.

## Documentation

Start with docs/README.md.

- Project status: docs/PROJECT-STATUS.md
- Database schema: docs/DATABASE-SCHEMA.md
- Master Data API: docs/API-MASTER-DATA.md
- API conventions: docs/API-CONVENTIONS.md
- Authentication: docs/AUTHENTICATION.md
- Client integration: docs/CLIENT-INTEGRATION.md
- Development and deployment: docs/DEVELOPMENT.md

Client agent skills:
- Web: skills/web/SKILL.md
- Android: skills/android/SKILL.md
- Desktop: skills/desktop/SKILL.md

Implemented API modules cover prospects and follow-ups, master data, applications and decisions, contracts, payments, documents, targets and holidays, and reports. All business routes are organized under `src/features` using a Feature-Based Modular Monolith. Runtime use requires configured Neon and R2 credentials, applied migrations, and initial operator provisioning.

## Stack

- Cloudflare Workers
- Hono
- TypeScript
- Neon PostgreSQL
- Drizzle ORM
- Better Auth
- Resend transactional email (planned)

## Environments

| Environment | Runtime | Cloudflare account |
| --- | --- | --- |
| Development | Local Wrangler at http://localhost:8787 | Not deployed |
| Staging | Cloudflare Worker `workds-api-staging` | Dedicated Staging account |
| Production | Cloudflare Worker `workds-api` | Dedicated Production account |

Development uses the Neon Development database and the Development R2 bucket. Staging and Production use their own Neon databases, R2 buckets, and separate Cloudflare accounts.

## Local development

Requirements: Node.js 22 and npm.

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

The local API is available at http://localhost:8787. Check `GET /health` and `GET /health/ready`.

## Database commands

```bash
npm run db:generate
npm run db:migrate
npm run db:studio
```

Drizzle Kit reads DATABASE_URL from the untracked local .env file. Use the Neon direct endpoint for migrations and bootstrap; the local Worker uses the pooled endpoint in .dev.vars. Verify the target Neon branch before applying migrations.

## Deployment

Only Staging and Production are deployed to Cloudflare. Deployments are manual through GitHub Actions → Deploy Worker. Configure the `staging` and `production` GitHub Environments with their own Cloudflare account ID, API token, Neon connection, R2 credentials, and Worker URL. Configure Production with required reviewers.

Never commit real credentials or `.dev.vars`. Do not deploy Development to Cloudflare.
