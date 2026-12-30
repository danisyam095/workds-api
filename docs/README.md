# Workds API Documentation

This documentation describes the current backend foundation and the intended client integration contract for Web, Android, and Desktop.

## Read first

1. [Project status](./PROJECT-STATUS.md) — what exists versus what is planned.
2. [Database schema](./DATABASE-SCHEMA.md) — table inventory, types, and migration state.
3. [Prospect and Follow-up API](./API-PROSPECTS.md).
4. [Master Data API](./API-MASTER-DATA.md).
5. [Application Submission API](./API-APPLICATIONS.md).
6. [Application Decision API](./API-APPLICATION-DECISIONS.md).
7. [Contract API](./API-CONTRACTS.md).
8. [Payment API](./API-PAYMENTS.md).
9. [Document Management API](./API-DOCUMENTS.md).
10. [Targets and Holiday Calendar API](./API-TARGETS-CALENDAR.md).
11. [Reports API](./API-REPORTS.md).
12. [API conventions](./API-CONVENTIONS.md).
13. [Authentication](./AUTHENTICATION.md).
14. [Client integration](./CLIENT-INTEGRATION.md).
15. [Local development and deployment](./DEVELOPMENT.md).

## Client agent skills

- [Web client skill](../skills/web/SKILL.md)
- [Android client skill](../skills/android/SKILL.md)
- [Desktop client skill](../skills/desktop/SKILL.md)

## Contract status

The repository includes Hono/Cloudflare Worker foundation, Neon/Drizzle schema and migrations, Better Auth, prospect/follow-up and master-data APIs, application submission and decision APIs, manual contract recording, partial payment recording/edit/delete, monthly target and manual holiday APIs, performance/RO/Booking Quality reports, and private R2 document lifecycle routes. These endpoints remain subject to CI, migration, storage credential, seed, and end-to-end verification. No Worker deployment or operator bootstrap has been verified.

