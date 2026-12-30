# Agent Instructions

## Start here

Before making changes, read:

1. `docs/README.md`
2. `docs/PROJECT-STATUS.md`
3. The relevant API and client integration documents.
4. The matching skill under `skills/web`, `skills/android`, or `skills/desktop` when working on a client.

## Contract integrity

- The backend is the source of truth for business rules, validation, authorization, and workflow transitions.
- Never assume a planned endpoint is implemented. Verify route code and tests.
- Do not invent endpoint paths, payloads, response fields, enum values, or error codes.
- Update docs and affected client skills whenever an API contract changes.
- Keep current implemented behavior and planned behavior clearly distinguished.
- Do not change the old `marketing-assistant` repository or import its operational data.

## Security

- Never commit secrets, tokens, credentials, private customer data, or production data.
- Do not log passwords, session tokens, NIK, full phone numbers, private document URLs, or financial details.
- Do not expose database or object-storage credentials to clients.
- Preserve private document storage and server-side content verification.

## Engineering

- Use strict TypeScript.
- Validate all untrusted input on the server.
- Keep business logic out of client applications.
- Use transactions for multi-record business workflows.
- Use integer IDR values, never floating-point money calculations.
- Preserve date-only semantics for business dates and UTC timestamps for instants.
- Add tests for behavior and update documentation in the same change.
- Run `npm run typecheck` and `npm run build` before declaring a change verified.

## Client-specific skills

- Web: `skills/web/SKILL.md`
- Android: `skills/android/SKILL.md`
- Desktop: `skills/desktop/SKILL.md`
