# Project Status

## Purpose

workds-api is a new REST API backend for Workds. It is separate from the existing marketing-assistant repository. The existing repository and its operational data must remain unchanged.

## Target stack

| Concern | Selected technology | Status |
|---|---|---|
| Runtime | Cloudflare Workers | Scaffold configured; deployment not verified |
| HTTP framework | Hono | Implemented |
| Language | TypeScript | Configured |
| Database | Neon PostgreSQL | Serverless driver scaffolded; no database URL configured |
| ORM and migrations | Drizzle ORM | Runtime and 22-table schema definitions added; initial migration not yet generated/applied |
| Authentication | Better Auth | Planned; not integrated |
| Transactional email | Resend | Selected; not integrated |
| Object storage | Cloudflare R2 | Planned; not configured |

## Clients

The API is designed for three clients sharing one account system: Web, Android, and Desktop. Clients must use the same server-side identity and business rules and must not access the database directly.

## Current implemented endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | / | Basic service status |
| GET | /health | Liveness response |
| GET | /health/ready | Neon database readiness probe |

/health is a liveness check. /health/ready checks the Neon connection and returns HTTP 503 when the database is unavailable or not configured.

## Database schema

Drizzle schema modules define the 22 planned tables: five authentication tables, two prospecting tables, four master-data tables, two application tables, three financing tables, two target/calendar tables, and four document-management tables.

The schema is not yet an applied database migration. Some cross-row and lifecycle rules require PostgreSQL triggers/functions in addition to the Drizzle table declarations. See Database Schema.

## Planned API areas

- Authentication under /api/auth/*.
- Versioned application API under /api/v1/*.
- Current account and session management.
- Prospect and follow-up management.
- Member, guarantor, partner, and vehicle master data.
- Applications and decisions.
- Contracts, installment schedules, and payment references.
- Document management.
- Targets, calendar, and reporting.

These are planned areas, not implemented routes.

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
