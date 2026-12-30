---
name: workds-api-desktop-client
description: Integrate or maintain the Workds Desktop client against workds-api. Use when implementing desktop authentication, secure credential storage, API networking, or business workflows.
---

# Workds API — Desktop Client Skill

## Read these sources first

1. `docs/PROJECT-STATUS.md`
2. `docs/API-PROSPECTS.md` when working on prospect/follow-up flows.
3. `docs/API-MASTER-DATA.md` when working on members, guarantors, partners, or vehicles.
4. `docs/API-CONVENTIONS.md`
5. `docs/AUTHENTICATION.md`
6. `docs/CLIENT-INTEGRATION.md`

## Non-negotiable rules

- The API is the source of truth for business rules, status transitions, calculations, and authorization.
- Never connect the Desktop client directly to Neon or R2 using server credentials.
- Never bundle Resend, Cloudflare, Neon, Better Auth server secrets, or database credentials in the desktop package.
- Use the shared Better Auth account system.
- The Better Auth Bearer plugin is configured. Use the bearer-session flow only after database migration, operator bootstrap, and end-to-end auth tests pass.
- Store credentials in the operating system credential vault through a maintained secure-storage library.
- Never store bearer tokens in plaintext configuration files, renderer localStorage, logs, or crash reports.
- Do not assume planned endpoints exist.
- Do not invent endpoint paths, payloads, enums, or response fields.

## Process and networking security

- Keep privileged API calls in the trusted main/native process, not an untrusted renderer.
- Keep the API base URL in environment/build configuration.
- Use HTTPS outside local development.
- Send `Authorization: Bearer <token>` only after the environment's bearer login smoke test passes.
- Send `Accept: application/json` and the appropriate content type.
- Apply request timeouts and cancellation.
- Retry only safe or explicitly idempotent operations.
- Respect 429 and Retry-After.
- Do not weaken CORS to address a native desktop networking problem.

## Authentication

- Never log credentials or session tokens.
- On 401, clear invalid local authentication state and request sign-in.
- On 403, keep the session and show an access-denied state.
- Logout must revoke the server session and remove local credentials.
- Support server-side revocation for a lost or compromised device.
- Do not trust locally cached profile data as authentication.

## Business data

- The server owns workflow transitions, calculations, and authorization.
- Use integer-IDR values for money; avoid floating-point business calculations.
- Treat business dates as date-only values, not local timestamps.
- Avoid writing sensitive customer data to local logs, caches, or crash dumps.
- Keep downloaded private documents in protected application storage and clean temporary files.

## Before finishing a change

- Verify the endpoint exists in backend code and current documentation.
- Add request/response serialization and error handling tests.
- Cover offline, timeout, 401, 403, 409, 422, 429, and server failures.
- Update this skill and shared docs when the API contract changes.
