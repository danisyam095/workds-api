# Workds API Documentation

This documentation describes the current backend foundation and the intended client integration contract for Web, Android, and Desktop.

## Read first

1. [Project status](./PROJECT-STATUS.md) — what exists versus what is planned.
2. [API conventions](./API-CONVENTIONS.md) — URL, request, response, and error conventions.
3. [Authentication](./AUTHENTICATION.md) — shared identity and platform-specific session transport.
4. [Client integration](./CLIENT-INTEGRATION.md) — platform requirements for Web, Android, and Desktop.
5. [Local development and deployment](./DEVELOPMENT.md) — run and deploy the Worker.

## Client agent skills

- [Web client skill](../skills/web/SKILL.md)
- [Android client skill](../skills/android/SKILL.md)
- [Desktop client skill](../skills/desktop/SKILL.md)

## Contract status

The repository currently contains only the Hono Worker foundation and health endpoints. Authentication, database access, business routes, file upload, and the endpoints described as planned below are not implemented yet. Treat this documentation as the design contract, not proof that a route is already available.

When implementation differs from this documentation, update the documentation and the relevant client skill in the same change. Do not silently invent API behavior in a client.
