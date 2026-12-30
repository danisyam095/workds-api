# Workds API Documentation

This documentation describes the current backend foundation and the intended client integration contract for Web, Android, and Desktop.

## Read first

1. [Project status](./PROJECT-STATUS.md) — what exists versus what is planned.
2. [Database schema](./DATABASE-SCHEMA.md) — table inventory, types, and migration state.
3. [Prospect and Follow-up API](./API-PROSPECTS.md) — prospect and follow-up endpoints.
4. [Master Data API](./API-MASTER-DATA.md) — member, guarantor, partner, and vehicle endpoints.
5. [Application Submission API](./API-APPLICATIONS.md) — atomic submission, master upserts, snapshots, and HAP.
6. [Application Decision API](./API-APPLICATION-DECISIONS.md) — decision read/write endpoints and locking rules.
7. [Contract API](./API-CONTRACTS.md) — manual contract recording, top-up checks, and installment schedule creation.
5. [Application Decision API](./API-APPLICATION-DECISIONS.md) — decision read/write endpoints and locking rules.
6. [API conventions](./API-CONVENTIONS.md) — URL, request, response, and error conventions.
7. [Authentication](./AUTHENTICATION.md) — shared identity and platform-specific session transport.
8. [Client integration](./CLIENT-INTEGRATION.md) — platform requirements for Web, Android, and Desktop.
9. [Local development and deployment](./DEVELOPMENT.md) — run and deploy the Worker.

## Client agent skills

- [Web client skill](../skills/web/SKILL.md)
- [Android client skill](../skills/android/SKILL.md)
- [Desktop client skill](../skills/desktop/SKILL.md)

## Contract status

The repository contains the Hono Worker foundation, Neon/Drizzle runtime, schema definitions and migration files for 22 application tables, Better Auth configuration, prospect/follow-up endpoints, master-data endpoints for members, guarantors, partners, and vehicles, application submission and application decision read/write endpoints. The three schema migrations are applied to Neon Development. Authentication and business routes still require configured Worker secrets and a bootstrapped operator session. Payments, document upload/storage, targets, calendar, and reporting remain unimplemented.

Treat design documents as contracts, not proof that a route is available. When implementation differs from this documentation, update the documentation and the relevant client skill in the same change. Do not silently invent API behavior in a client.
