# workds-api

REST API for the Workds application, designed for Web, Android, and Desktop clients.

## Documentation

Start with the [documentation index](docs/README.md).

- [Project status and implemented routes](docs/PROJECT-STATUS.md)
- [REST API conventions](docs/API-CONVENTIONS.md)
- [Authentication contract](docs/AUTHENTICATION.md)
- [Cross-platform client integration](docs/CLIENT-INTEGRATION.md)
- [Development and deployment](docs/DEVELOPMENT.md)

Client agent skills:

- [Web client skill](skills/web/SKILL.md)
- [Android client skill](skills/android/SKILL.md)
- [Desktop client skill](skills/desktop/SKILL.md)

Important: implemented endpoints are `GET /`, `GET /health`, and `GET /health/ready`. Database runtime scaffolding is present, but no database URL, business schema, migrations, authentication, business endpoints, or document storage are configured yet. See [Project Status](docs/PROJECT-STATUS.md) before integrating.

## Stack

- Cloudflare Workers
- Hono
- TypeScript
- Neon PostgreSQL (driver scaffolded)
- Drizzle ORM (runtime and migration tooling scaffolded)
- Better Auth (planned)
- Resend transactional email (planned)

## Environments

| Environment | Worker |
| --- | --- |
| Development | `workds-api-dev` |
| Staging | `workds-api-staging` |
| Production | `workds-api` |

All environments initially use Cloudflare Workers `workers.dev` URLs.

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

The initial API health endpoint is available at `GET http://localhost:8787/health`.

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

Cloudflare Worker secrets must be configured separately for each environment. Never commit real credentials or `.dev.vars`.

## Repository boundaries

This is a new backend project. It does not modify or import operational data from the existing `marketing-assistant` repository.
