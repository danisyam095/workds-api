# workds-api

REST API for the Workds application.

## Stack

- Cloudflare Workers
- Hono
- TypeScript
- Neon PostgreSQL (planned)
- Drizzle ORM (planned)
- Better Auth (planned)

## Environments

| Environment | Worker |
| --- | --- |
| Development | `workds-api-dev` |
| Staging | `workds-api-staging` |
| Production | `workds-api` |

All environments initially use Cloudflare Workers `workers.dev` URLs.

## Local development

Requirements: Node.js LTS and npm.

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

The initial API health endpoint is available at `GET /health`.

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

## Current scope

This repository is a new backend project. It does not modify or import operational data from the existing `marketing-assistant` repository.
