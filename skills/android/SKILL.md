---
name: workds-api-android-client
description: Integrate or maintain the Workds Android client against workds-api. Use when implementing Android authentication, secure token storage, API networking, or business workflows.
---

# Workds API — Android Client Skill

## Read these sources first

1. `docs/PROJECT-STATUS.md`
2. `docs/API-PROSPECTS.md` when working on prospect/follow-up flows.
3. `docs/API-MASTER-DATA.md` when working on members, guarantors, partners, or vehicles.
4. `docs/API-CONVENTIONS.md`
5. `docs/AUTHENTICATION.md`
6. `docs/CLIENT-INTEGRATION.md`

## Non-negotiable rules

- The API is the source of truth for business rules, status transitions, calculations, and authorization.
- Never connect Android directly to Neon or R2 using server credentials.
- Never embed Resend, Cloudflare, Neon, Better Auth server secrets, or database credentials in the APK.
- Use the shared Better Auth account system.
- The Better Auth Bearer plugin is configured. Use the bearer-session flow only after database migration, operator bootstrap, and end-to-end auth tests pass.
- Store credentials using Android Keystore-backed secure storage. Do not use plain SharedPreferences for bearer tokens.
- Do not assume planned endpoints exist.
- Do not invent paths, payloads, enums, or response fields.
- Never log tokens, passwords, NIK, full phone numbers, document URLs, or financial details.

## Networking

- Keep the API base URL in build-variant configuration.
- Use HTTPS outside local development.
- Send `Authorization: Bearer <token>` only after the environment's bearer login smoke test passes.
- Send `Accept: application/json`.
- Send `Content-Type: application/json` for JSON bodies only.
- Use connection and request timeouts.
- Cancel requests when their owning operation is cancelled.
- Retry only GET or operations with an explicit idempotency contract.
- Respect 429 and Retry-After.
- Native Android networking is not governed by browser CORS. Do not request broad CORS changes to fix native networking errors.

## Authentication and lifecycle

- Keep session credentials out of logs, analytics, crash reports, and unprotected backups.
- On 401, clear invalid credentials and return to sign-in.
- On 403, retain the valid session and show access denied.
- Logout must call the server revoke endpoint and clear local secure storage.
- Support server-side revocation for lost devices.
- Do not treat a locally cached user profile as proof of authentication.

## Data and documents

- Avoid persisting sensitive response bodies longer than required.
- Protect temporary document files and clear them when no longer needed.
- Do not expose private object-storage URLs as permanent public links.
- Do not perform client-side business status transitions.
- Use integer-IDR values; do not convert money to Float or Double for business calculations.

## Before finishing a change

- Verify the endpoint exists in backend code and documentation.
- Add serialization, repository, and error-mapping tests.
- Cover offline, timeout, 401, 403, 409, 422, 429, and server failures.
- Update this skill and shared docs when the API contract changes.
