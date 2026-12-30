# Project Status

## Purpose

`workds-api` is a new REST API backend for Workds. It is separate from the existing `marketing-assistant` repository. The existing repository and its operational data must remain unchanged.

## Target stack

| Concern | Selected technology | Status |
|---|---|---|
| Runtime | Cloudflare Workers | Scaffold configured; deployment not verified |
| HTTP framework | Hono | Implemented in the initial scaffold |
| Language | TypeScript | Configured |
| Database | Neon PostgreSQL | Driver scaffolded; no connection configured |
| ORM and migrations | Drizzle ORM | Runtime and migration tooling scaffolded; business schema not yet added |
| Authentication | Better Auth | Planned; not installed |
| Transactional email | Resend | Selected; not integrated |
| Object storage | Cloudflare R2 | Planned; not configured |

## Clients

The API is designed for three clients sharing one account system:

- Web browser application.
- Android native application.
- Desktop application.

The clients must use the same server-side identity and business rules. They must not duplicate business validation or access the database directly.

## Current implemented endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Basic service status |
| GET | `/health` | Liveness response (does not check dependencies) |
| GET | `/health/ready` | Database readiness probe (requires `DATABASE_URL`) |

`/health` is a liveness check. `/health/ready` checks the Neon connection and returns HTTP 503 when the database is unavailable or not configured. Email and object storage are not connected.

## Planned API areas

- Authentication under `/api/auth/*` (Better Auth handler).
- Versioned application API under `/api/v1/*`.
- Current account and session management.
- Prospect and follow-up management.
- Member, guarantor, partner, and vehicle master data.
- Applications and decisions.
- Contracts, installment schedules, and payment references.
- Document management.
- Targets, calendar, and reporting.

These are planned areas, not implemented routes. Business table definitions and migrations are intentionally deferred until repository visibility is private.

## Business constraints inherited from the source specification

- The first release is single-operator. Do not invent roles, multi-tenancy, organizations, or public signup.
- Business IDs use UUIDv7. Better Auth user IDs remain text identifiers.
- Monetary values are whole Indonesian rupiah and must not use floating-point arithmetic.
- Business dates use date-only semantics; audit timestamps use UTC timestamps.
- Follow-up records are append-only.
- Business workflow transitions must be enforced by server-side services and database constraints.
- Contract creation is recorded after external office-system confirmation.
- Payment records are manual references, not official financial transactions.
- Documents are private and require server-side content verification.
- No production data is imported from the old application as part of the fresh-database strategy.

## Engineering rule

Do not document a planned endpoint as available. Update this file whenever a major capability becomes implemented and verified.
