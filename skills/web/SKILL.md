---
name: workds-api-web-client
description: Integrate or maintain the Workds Web client against workds-api. Use when implementing web authentication, API requests, error handling, or business workflows.
---

# Workds API — Web Client Skill

## Read these sources first

1. `docs/PROJECT-STATUS.md`
2. `docs/API-PROSPECTS.md` when working on prospect/follow-up flows.
3. `docs/API-MASTER-DATA.md` when working on members, guarantors, partners, or vehicles.
4. `docs/API-CONVENTIONS.md`
5. `docs/AUTHENTICATION.md`
6. `docs/CLIENT-INTEGRATION.md`

## Non-negotiable rules

- The API is the source of truth for business rules, status transitions, calculations, and authorization.
- Never connect the Web client directly to Neon or R2 using server credentials.
- Never put Better Auth session tokens in localStorage or sessionStorage.
- The Better Auth cookie handler is mounted at /api/auth/*. Use cookie-based sessions after the Neon database, migrations, operator bootstrap, and end-to-end auth tests are complete.
- Use credentialed fetch requests for cross-origin cookie authentication.
- CORS and Better Auth trusted origins are separate configuration requirements.
- Do not assume planned endpoints exist. Check the current API implementation and Project Status.
- Do not invent request fields, response fields, enum values, or endpoint paths.
- Never log passwords, cookies, reset tokens, NIK, full phone numbers, or document URLs.

## API client requirements

- Centralize the API base URL in environment configuration.
- Use a typed API client and shared response/error types.
- Send `Accept: application/json`.
- Send `Content-Type: application/json` only when sending JSON.
- Use `credentials: "include"` for cookie-authenticated requests.
- Handle 401 as an authentication state change; handle 403 as an authorization error.
- Handle 409 as a business/state conflict and 422 as business validation failure.
- Respect 429 and Retry-After.
- Retry only safe or explicitly idempotent operations.
- Abort requests when a page or component no longer needs the result.

## Authentication

Use Better Auth's documented client integration. The server handler and configuration are present, but login is not operational until the database is migrated and the initial operator is provisioned. Do not manually recreate Better Auth sign-in, sign-out, verification, or password-reset endpoints from memory. Check the installed version's generated types and documentation.

## Business workflows

Do not locally decide that a prospect is ready, an application is approved, a contract is active, or an installment is paid. Submit allowed commands and render the authoritative response.

For monetary values, avoid JavaScript floating-point calculations. Follow the API's documented integer-IDR representation.

## Before finishing a change

- Verify endpoint existence in the backend.
- Add or update typed schemas and tests.
- Cover loading, empty, 401, 403, 409, 422, 429, and server-error states as relevant.
- Update API documentation and this skill when the contract changes.
