# REST API Conventions

## Base URL and versioning

The intended versioned API base path is:

```text
/api/v1
```

Authentication endpoints are mounted separately at:

```text
/api/auth/*
```

Do not add a second version prefix to Better Auth routes. The current Worker only implements `/` and `/health`; the versioned routes are planned.

## HTTP conventions

- Use HTTPS outside local development.
- Use resource-oriented nouns for paths.
- Use standard HTTP methods: GET, POST, PATCH, DELETE.
- Use JSON request and response bodies unless an endpoint explicitly documents another media type.
- Use ISO 8601 UTC timestamps for instants, for example `2026-12-30T05:00:00.000Z`.
- Use `YYYY-MM-DD` for business dates.
- Use integer values for whole-IDR money. Do not use floating-point values for money.
- Do not expose database stack traces or internal SQL errors to clients.

## Response envelope

The target response envelope for application endpoints is:

Success:

```json
{
  "success": true,
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali data yang dikirim.",
    "details": []
  }
}
```

The `details` property is optional and must not contain secrets or sensitive internal data. Existing health endpoint responses are an initial implementation; endpoint-specific contracts may add documented metadata.

## Status codes

| Status | Meaning |
|---|---|
| 200 | Request succeeded |
| 201 | Resource created |
| 202 | Accepted for asynchronous processing |
| 204 | Succeeded with no response body |
| 400 | Malformed or invalid request |
| 401 | Missing, invalid, or expired authentication |
| 403 | Authenticated but not permitted |
| 404 | Resource or route not found |
| 409 | State or uniqueness conflict |
| 413 | Request body too large |
| 415 | Unsupported media type |
| 422 | Valid syntax but business validation failed |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |
| 503 | Dependency temporarily unavailable |

## Pagination

For collection endpoints, use cursor pagination where practical. The exact query names and response metadata must be defined when the first collection endpoint is implemented. Clients must not assume an undocumented default page size.

## Validation

- Validate request bodies, query parameters, and path parameters on the server.
- Reject unknown or invalid enum values.
- Normalize phone numbers and vehicle registration values according to domain rules.
- Never trust client-provided ownership IDs, calculated totals, status transitions, or audit fields.
- Return stable machine-readable error codes.

## Idempotency and concurrency

For operations that may be retried and create financial or workflow records, define idempotency and database transaction behavior before implementation. Do not assume a retry is safe merely because the HTTP method is POST.

## Compatibility

- Additive optional response fields are generally backward-compatible.
- Renaming or removing fields, changing types, changing business meaning, or changing authentication behavior requires a compatibility plan.
- Do not change existing response semantics without updating all client skills and tests.


## Current authenticated identity

- GET /api/v1/me is implemented as a session check.
- The server derives the user from the Better Auth session; clients must not send a user ID to identify themselves.
- A missing or invalid session returns HTTP 401 with error code UNAUTHENTICATED.
- This endpoint is not evidence that other planned /api/v1 business endpoints exist.
