# Project Status

## Purpose

workds-api is a new REST API backend for Workds, separate from the existing marketing-assistant repository. The old repository and its operational data remain unchanged.

## Target stack

| Concern | Selected technology | Status |
|---|---|---|
| Runtime | Cloudflare Workers | Scaffold and deployment workflow configured; no Worker deployed |
| HTTP framework | Hono | Implemented |
| Language | TypeScript | Configured |
| Database | Neon PostgreSQL | Three environment projects created; all three schema baselines migrated |
| ORM and migrations | Drizzle ORM | 22-table schema and three migrations applied to Development |
| Authentication | Better Auth | Handler and single-operator configuration implemented; bootstrap and end-to-end verification pending |
| Transactional email | Resend | Selected; not integrated |
| Object storage | Cloudflare R2 | Three private environment buckets created and Worker bindings configured; Development CORS set; Staging/Production client origins and access-key secrets pending |

## Clients

The API is designed for Web, Android, and Desktop with one shared account system. Clients must use the same server-side identity and business rules and must not access the database directly.

## Current implemented endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | / | Basic service status |
| GET | /health | Liveness response |
| GET | /health/ready | Neon database readiness probe |
| GET, POST | /api/auth/* | Better Auth handler (requires configured database and secrets) |
| GET | /api/v1/me | Current authenticated operator and session (requires valid session) |
| GET, POST | /api/v1/members | List and create members |
| GET, PATCH | /api/v1/members/:id | Read and update member |
| GET, POST | /api/v1/guarantors | List and create guarantors |
| GET, PATCH | /api/v1/guarantors/:id | Read and update guarantor |
| GET, POST | /api/v1/partners | List and create partners |
| GET, PATCH | /api/v1/partners/:id | Read and update partner |
| GET, POST | /api/v1/vehicles | List and create vehicles |
| GET | /api/v1/applications | List applications with decision and contract summary |
| POST | /api/v1/applications | Submit an application atomically from a ready prospect |
| GET | /api/v1/applications/:id | Read immutable application snapshot and related decision/contract |
| GET | /api/v1/applications/:id/decision | Read an application decision |
| PUT | /api/v1/applications/:id/decision | Create or update an application decision before contract lock |
| GET | /api/v1/contracts | List contracts with status and member/vehicle summary |
| GET | /api/v1/contracts/:id | Read contract details and installment balances |
| POST | /api/v1/applications/:id/contract | Record a manually confirmed contract and create its installment schedules atomically |
| POST | /api/v1/installments/:id/payments | Record partial payment and recalculate contract payoff |
| PATCH, DELETE | /api/v1/payments/:id | Correct or delete payment and recalculate contract status |
| GET | /api/v1/contracts/:id/payments | Read installment and payment history |
| GET, PUT | /api/v1/targets/monthly | Read or set monthly target |
| GET, POST | /api/v1/holidays | Read or add manual holidays |
| DELETE | /api/v1/holidays/:id | Remove manual holiday |
| GET | /api/v1/reports/performance | DTD/MTD/YTD booking and HKE target report |
| GET | /api/v1/reports/ro/:memberId | RO history facts |
| GET | /api/v1/reports/booking-quality/:contractId | First-three-installment facts |
| GET | /api/v1/documents/requirements | Read current document slot configuration |
| GET | /api/v1/documents/owners/:ownerType/:ownerId | Read document inventory for an owner |
| POST | /api/v1/documents/uploads | Create pending document and presigned R2 upload URL |
| POST | /api/v1/documents/:id/complete | Verify uploaded object and activate attachment |
| GET | /api/v1/documents/:id/download | Issue authorized presigned download URL |
| DELETE | /api/v1/documents/:id | Soft-delete document with 30-day retention |
| POST | /api/v1/documents/:id/restore | Restore a document within retention |
| POST | /api/v1/documents/cleanup | Secret-protected cleanup and reconciliation batch |
| GET, PATCH | /api/v1/vehicles/:id | Read and update vehicle |
| GET | /api/v1/prospects | List prospects (requires valid session) |
| POST | /api/v1/prospects | Create prospect (requires valid session) |
| GET | /api/v1/prospects/:id | Prospect detail and follow-up timeline |
| PATCH | /api/v1/prospects/:id | Update editable prospect fields |
| POST | /api/v1/prospects/:id/follow-ups | Append follow-up and transition prospect status atomically |

/health is a liveness check. /health/ready checks the Neon connection and returns HTTP 503 when the database is unavailable or not configured.

## Database schema and migrations

Drizzle schema modules define 22 tables. All three migrations are applied independently to Development, Staging, and Production Neon databases. Live catalog checks confirmed 22 public base tables, 17 non-internal triggers, 3 migration records, and 34 document requirement rows (11 required, 23 optional) in each environment. No operational/customer data was imported.

## Authentication

Better Auth is configured for email/password sign-in with public signup disabled, seven-day sessions, database-backed rate limiting, UUIDv7 text IDs, and bearer token support for native clients. The initial operator bootstrap and end-to-end auth tests remain pending. Worker runtime secrets are not yet configured and no Worker deployment has been verified.

## Planned business API areas

- Current account and session management.
- Prospect and follow-up management.
- Member, guarantor, partner, and vehicle master data.
- Application submission and decisions.
- Contracts, installment schedules, and payment references.
- Document management.
- Targets, calendar, and reporting.

The following master-data routes are implemented: members, guarantors, partners, and vehicles (list/create/detail/update). Application submission, decision read/write, manual contract recording, partial payment record/correction/deletion, monthly targets, manual holidays, performance/RO/Booking Quality reports, and private R2 document lifecycle routes are implemented in source. Payment changes lock the contract and schedule and recalculate payoff status; top-up-closed contracts remain final. R2 presigned URL credentials and cleanup secrets are not configured yet; document requirement seed must be run on each environment after migration. WebP validation currently checks container/chunk structure, dimensions, size and SHA-256, but does not perform full codec decode. No route has been verified end-to-end against a deployed Worker.

## Business constraints

- The first release is single-operator. Do not invent roles, multi-tenancy, organizations, or public signup.
- Business IDs use UUIDv7. Better Auth IDs remain text identifiers.
- Monetary values are whole Indonesian rupiah stored as PostgreSQL bigint; never use floating-point arithmetic.
- Business dates use PostgreSQL date; audit timestamps use timestamptz.
- Follow-up records are append-only.
- Business workflow transitions must be enforced by server-side services and database constraints/triggers.
- Contract creation is recorded after external office-system confirmation.
- Payment records are manual references, not official financial transactions.
- Documents are private and require server-side content verification.
- No operational data is imported from the old application.

## Engineering rule

Do not document a planned endpoint as available. Update this file whenever a major capability becomes implemented and verified.
