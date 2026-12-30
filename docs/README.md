# Workds API Documentation

This documentation describes the current backend foundation and the intended client integration contract for Web, Android, and Desktop.

## Read first

1. [Project status](./PROJECT-STATUS.md) — what exists versus what is planned.
2. [Database schema](./DATABASE-SCHEMA.md) — table inventory, types, and migration caveats.
3. [Prospect and Follow-up API](./API-PROSPECTS.md) — implemented prospect and follow-up endpoints.
4. [Master Data API](./API-MASTER-DATA.md) — member, guarantor, partner, and vehicle endpoints.
5. [API conventions](./API-CONVENTIONS.md) — URL, request, response, and error conventions.
6. [Authentication](./AUTHENTICATION.md) — shared identity and platform-specific session transport.
7. [Client integration](./CLIENT-INTEGRATION.md) — platform requirements for Web, Android, and Desktop.
8. [Local development and deployment](./DEVELOPMENT.md) — run and deploy the Worker.
## Client agent skills

- [Web client skill](../skills/web/SKILL.md)
- [Android client skill](../skills/android/SKILL.md)
- [Desktop client skill](../skills/desktop/SKILL.md)

## Contract status

The repository contains the Hono Worker foundation, Neon/Drizzle runtime scaffold, Drizzle schema definitions for the 22 application tables, and health endpoints. Better Auth, business API routes, database migrations, and file upload are not yet verified as implemented. Treat design documents as contracts, not proof that a route is available.

When implementation differs from this documentation, update the documentation and the relevant client skill in the same change. Do not silently invent API behavior in a client.
