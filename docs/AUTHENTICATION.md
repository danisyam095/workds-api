# Authentication Contract

## Status

Better Auth is selected but not integrated yet. The paths and flows in this document are planned. The only currently available routes are `/` and `/health`.

## Shared identity

Web, Android, and Desktop use the same Better Auth user identity and server-side session system. A user must not need separate accounts for each platform.

The initial product model is single-operator. There is no public signup and no assumed role hierarchy. Account provisioning is an administrative/bootstrap operation, not a public client feature.

## Session transport by platform

| Client | Planned transport | Client storage |
|---|---|---|
| Web | Secure HttpOnly cookie | Browser-managed cookie; never copy session token into localStorage |
| Android | Bearer session token | Android Keystore-backed secure storage |
| Desktop | Bearer session token | OS credential vault / secure storage |

The Better Auth Bearer plugin is the selected direction for native clients. Verify the exact plugin configuration and response behavior against the installed Better Auth version before implementation. Do not invent a token exchange endpoint.

## Planned auth route mount

`/api/auth/*` is reserved for Better Auth. Better Auth owns its documented sign-in, sign-out, session, verification, and password-reset endpoints. Client code must not hard-code undocumented paths or payloads. Confirm the active Better Auth configuration and generated API types before calling an endpoint.

## Protected application requests

- Web sends cookies with credentialed requests to the API.
- Android and Desktop send `Authorization: Bearer <session-token>`.
- The API validates the session server-side on every protected request.
- A client-side cached profile is presentation data, not proof of authentication.
- On 401, clear invalid local authentication state and return to the sign-in flow.
- On 403, keep the session but show an access-denied state.
- Never log passwords, cookies, bearer tokens, reset tokens, or verification tokens.

## CORS and trusted origins

CORS is a browser policy. It does not replace authentication or authorization, and it is not a security boundary for native applications.

- Maintain an explicit allowlist of exact Web origins.
- Never use wildcard origin together with credentials.
- Configure Better Auth trusted origins separately from Hono CORS.
- Native apps must not be treated as trusted merely because they can send an Origin header.
- Add production origins only after the actual Web host is selected.

The scaffold currently has an environment variable `CORS_ORIGINS`. Development allows the local Vite origin by default; staging and production allowlists are intentionally empty.

## Session lifecycle

The current design target is a seven-day session lifetime and one-day update age, subject to Better Auth configuration and testing. A 24-hour idle timeout is a separate policy and is not automatically guaranteed by the update-age setting.

Required behavior:
- Sign out revokes the current server-side session.
- Password reset revokes existing sessions according to the final Better Auth configuration.
- Users can revoke another session only if it belongs to their account.
- A lost device must be revocable from another authenticated session.
- Session expiration and revocation must be enforced by the API, not only by the client.

## Account security

- Disable public signup.
- Verify email before enabling the final production account flow.
- Use rate limiting for sign-in and password recovery.
- Return generic password-reset request responses to avoid account enumeration.
- Use short-lived, single-use verification/reset tokens.
- Do not send passwords by email.
- Store Resend and Better Auth credentials only as server-side Worker secrets.

## Planned current-user endpoints

The following are application-level proposals, not implemented routes:

- `GET /api/v1/me`
- `PATCH /api/v1/me`
- `GET /api/v1/me/sessions`
- `DELETE /api/v1/me/sessions/:id`
- `POST /api/v1/me/sessions/revoke-others`
- `POST /api/v1/me/sessions/revoke-all`

Define exact request and response schemas when implementing these routes. Do not assume Better Auth exposes these exact paths.
