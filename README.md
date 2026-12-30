# workds-api

REST API for the Workds application, designed for Web, Android, and Desktop clients.

## Documentation

Start with the documentation index in docs/README.md.

- Project status: docs/PROJECT-STATUS.md
- Database schema: docs/DATABASE-SCHEMA.md
- REST API conventions: docs/API-CONVENTIONS.md
- Authentication contract: docs/AUTHENTICATION.md
- Cross-platform client integration: docs/CLIENT-INTEGRATION.md
- Development and deployment: docs/DEVELOPMENT.md

Client agent skills:
- Web: skills/web/SKILL.md
- Android: skills/android/SKILL.md
- Desktop: skills/desktop/SKILL.md

Implemented endpoints are GET /, GET /health, and GET /health/ready. Neon/Drizzle runtime and schema definitions are present, but no Neon database is configured and no migration has been applied. Authentication, business endpoints, and document storage remain unimplemented.

## Stack

- Cloudflare Workers
- Hono
- TypeScript
- Neon PostgreSQL
- Drizzle ORM
- Better Auth (next integration phase)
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

Drizzle Kit reads DATABASE_URL from a local, untracked .env file. Verify the target Neon branch before applying migrations. The initial migration and required database triggers still need to be generated/reviewed and tested before any Neon environment is considered ready.

## Deployment

Authenticate Wrangler with the Cloudflare account:

```bash
npx wrangler login
```

Deploy to the selected environment:

```bash
npm run deploy:dev
npm run deploy:staging
npm run deploy:production
```

Cloudflare Worker secrets must be configured separately for each environment. Never commit real credentials or .dev.vars.

## Repository boundaries

This is a new backend project. It does not modify or import operational data from the existing marketing-assistant repository.
