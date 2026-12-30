# Client Integration Guide

## Shared rules

All clients integrate with the same API host and server-side business rules.

- API root: environment-specific Worker URL.
- Planned application API prefix: `/api/v1`.
- Better Auth mount: `/api/auth/*` (handler configured; requires database migration and initial operator bootstrap).
- Use HTTPS except local development.
- Do not connect clients directly to Neon PostgreSQL or R2 credentials.
- Do not embed server secrets in client applications.
- Treat this document's planned routes as unavailable until implemented and recorded in [Project Status](./PROJECT-STATUS.md).

## Web

- Use the browser cookie session.
- Send credentialed requests when calling the API across origins.
- Never put session tokens in localStorage or sessionStorage.
- Keep the API origin in environment configuration, not scattered constants.
- Use exact CORS allowlist origins.
- Handle 401 by clearing client auth state and directing the user to sign in.
- Handle 403 separately from 401.
- Avoid caching sensitive personal and financial responses in shared caches.

## Android

- Use the shared account system and Better Auth native-client bearer flow after database migration, initial operator bootstrap, and end-to-end authentication tests pass.
- Store session credentials using Android Keystore-backed encrypted storage.
- Never store bearer tokens in plain SharedPreferences, logs, analytics, crash reports, or backups without appropriate protection.
- Send the bearer token in the Authorization header over HTTPS.
- Do not assume browser CORS applies to native HTTP clients.
- Support logout and server-side session revocation.
- Do not embed Resend, Neon, Cloudflare, or Better Auth server secrets in the APK.

## Desktop

- Use the shared account system and Better Auth bearer flow once implemented.
- Store credentials in the platform credential vault (for example, Windows Credential Manager, macOS Keychain, or Linux Secret Service) through a maintained secure-storage library.
- Do not store bearer tokens in plaintext configuration files, renderer localStorage, logs, or crash reports.
- Keep privileged API calls in the trusted application process, not an untrusted web renderer.
- Send bearer tokens only over HTTPS.
- Support logout and server-side session revocation.
- Do not embed server-side secrets in the desktop package.

## Request behavior

- Set `Accept: application/json`.
- Set `Content-Type: application/json` for JSON request bodies.
- Do not set Content-Type for bodyless requests.
- Use AbortController or the platform equivalent for timeouts/cancellation.
- Retry only safe/idempotent operations automatically. For mutation requests, follow the endpoint's idempotency contract.
- Do not retry 401 indefinitely.
- Respect 429 and Retry-After if provided.

## Error handling

Clients should branch on HTTP status and stable `error.code`, not localized message text. Show user-friendly Indonesian messages, but retain safe diagnostic context for developers. Never display raw server stack traces.

## Data handling

Workds may process identity, contact, vehicle, financing, and document information. Clients must:
- collect only fields required by the current workflow;
- avoid logging full NIK, phone numbers, addresses, document URLs, and financial details;
- protect downloaded files and clear temporary copies when no longer needed;
- not invent status transitions locally;
- display authoritative server state after successful mutations.

## API changes

Before integrating a new endpoint, read its route implementation, request schema, response schema, and tests. If an endpoint is not implemented, do not mock it as though it were a live server capability.
