# Authentication Contract

## Provider and account model

The API uses Better Auth with PostgreSQL persistence through Drizzle ORM. The first release is single-operator: public sign-up is disabled, there are no application roles, no organization model, and no multi-tenant boundary.

The API uses one shared identity across Web, Android, and Desktop:

- Web uses the secure Better Auth session cookie.
- Android and Desktop use the Better Auth Bearer plugin and must store the returned session token in platform secure storage (Android Keystore / encrypted preferences; Desktop OS credential vault).
- All clients call the same API and share server-side authorization and business rules.

## Implemented configuration

- Better Auth handler mounted at /api/auth/* for GET and POST.
- Email/password sign-in enabled.
- Public email/password sign-up disabled.
- Session lifetime configured to seven days; update age configured to one day.
- Database-backed rate limiting uses the rate_limits table.
- Better Auth IDs use UUIDv7-formatted text identifiers.
- Bearer plugin enabled for native clients.
- CSRF and origin checks remain enabled.
- Cloudflare Workers nodejs_compat enabled for Better Auth runtime requirements.

The handler is not operational until the Neon database is provisioned, migrations are applied, and the initial operator account is created. Do not claim authentication is production-ready until these steps and end-to-end login tests pass.

## Environment

Local Worker configuration in .dev.vars:
- DATABASE_URL
- BETTER_AUTH_URL
- BETTER_AUTH_SECRET (at least 32 characters)
- AUTH_TRUSTED_ORIGINS (comma-separated exact origins)

Drizzle Kit and the bootstrap CLI read DATABASE_URL and Better Auth values from a local .env file. Never commit either file or any real credential.

CORS_ORIGINS and AUTH_TRUSTED_ORIGINS are separate controls:
- CORS_ORIGINS controls browser cross-origin access at Hono.
- AUTH_TRUSTED_ORIGINS controls Better Auth trusted-origin checks.
Keep both exact allowlists; do not use wildcard origins with credentialed browser sessions.

## Security rules

- Never add public signup or self-service account creation.
- Do not add roles, organizations, or multi-tenant behavior without a product decision.
- Never log session tokens, cookies, passwords, password hashes, or verification values.
- Browser requests use credentials only with explicit allowlisted origins.
- Native clients send Authorization: Bearer <session-token>; never put tokens in URLs or ordinary logs.
- Revoke sessions when the operator password is reset.
- The initial operator account must be provisioned through a controlled server-side bootstrap procedure, not a public API endpoint.

## API surface

Better Auth owns the routes under /api/auth/*. Client integrations should use Better Auth's supported client APIs rather than manually constructing sign-in payloads.

Business API endpoints under /api/v1/* must validate the current session server-side. Do not trust client-provided user IDs.


## Current-session endpoint

GET /api/v1/me validates the current Better Auth session using the request cookie or Bearer token and returns the current user identity plus session expiry. It returns HTTP 401 when no valid session is present. This endpoint is intended for clients to restore/check their signed-in state; it is not a user-directory or account-management endpoint.
