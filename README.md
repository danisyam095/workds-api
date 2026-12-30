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
- Development: docs/DEVELOPMENT.md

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

| Environment | Worker |
| --- | --- |
| Development | workds-api-dev |
| Staging | workds-api-staging |
| Production | workds-api |

All environments initially use Cloudflare Workers workers.dev URLs.

## Local development

Requirements: Node.js 22 or supported current LTS and npm.

```bash
git clone https://github.com/danisyam095/workds-api.git
cd workds-api
npm install
cp .dev.vars.example .dev.vars
npm run typecheck
npm run dev
```

## Database commands

```bash
npm run db:generate
npm run db:migrate
npm run db:studio
```

Drizzle Kit reads DATABASE_URL from a local, untracked .env file. Verify the target Neon branch before applying migrations. The baseline migrations and document requirement slots are already applied to the isolated Development, Staging, and Production Neon projects. Verify the selected environment before running any migration.

## Deployment

Authenticate Wrangler with Cloudflare, configure secrets and exact origins for each environment, then deploy:

```bash
npx wrangler login
npm run deploy:dev
npm run deploy:staging
npm run deploy:production
```

Cloudflare Worker secrets must be configured separately for each environment. Never commit real credentials or .dev.vars.

## Repository boundaries

This is a new backend project. It does not modify or import operational data from the existing marketing-assistant repository.
