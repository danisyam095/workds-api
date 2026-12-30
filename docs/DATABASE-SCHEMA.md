# Database Schema

## Source of truth

The Drizzle definitions under `src/db/schema` model the 22 application tables from the audited source specification. They define table columns, PostgreSQL enums, foreign keys, unique constraints, and check/index rules.

Three schema-only migration steps are checked into `drizzle/`:
- `20261205154146_final_baseline`: complete initial schema, constraints, indexes, database functions/triggers, and initial document slot configuration.
- `20261206094333_dry_alex_power`: creates the rate_limits table.
- `20261206095032_late_hercules`: finalizes rate_limits with a text ID primary key and unique key.

The migration seed inserts approved document slot configuration only. It does not import users, prospects, applications, payments, documents, or operational/customer data from the old application.

## Table inventory

- Authentication: users, sessions, accounts, verifications, rate_limits.
- Prospecting: prospects, follow_ups.
- Master data: members, guarantors, partners, vehicles.
- Applications: applications, application_decisions.
- Financing: contracts, installment_schedules, payments.
- Targets and calendar: monthly_targets, holidays.
- Documents: documents, document_requirements, document_attachments, document_audit_events.

## Database enforcement

The migrations include PostgreSQL trigger/function enforcement for:
- Follow-up append-only behavior.
- Contract and decision relationship validity and single-active-contract guards.
- Payment over-allocation prevention and contract status recalculation.
- Immutable installment schedules and schedule-to-decision consistency.
- Document purge timestamp calculation, attachment ownership/type consistency, replacement validation, and audit append-only behavior.
- Document requirement identity protection.

## Migration state

The Development Neon database `workds_api` has all three migrations applied. A live catalog check confirmed 22 public base tables, 17 non-internal triggers, and 3 rows in `drizzle.__drizzle_migrations`. This confirms schema creation only; no operational/customer records were seeded. Staging and Production migration state must be checked independently before use.

## IDs and money

- Domain IDs use UUIDv7 generated in the application by `createUuidV7()`.
- Better Auth IDs are text values generated with the same UUIDv7 format.
- Monetary columns use PostgreSQL bigint and Drizzle bigint mode. Serialize monetary values as decimal strings at API boundaries; do not convert to JavaScript number or floating point.
- Business dates use PostgreSQL date; audit/system timestamps use timestamptz.
- Better Auth adapter timestamps use timestamp without time zone as specified by its schema.

## Runtime connection

The Worker uses Neon serverless WebSocket Pool with Drizzle. The pool is created per request and closed in a finally block. Do not keep a WebSocket Pool at module scope or reuse it between Worker requests. Runtime uses a Neon pooled connection URL. Interactive transaction flows use the WebSocket driver.

## Migration workflow

1. Put the Neon direct connection URL in the local, untracked `.env` file as `DATABASE_URL`.
2. Run `npm run db:check` to validate the migration chain.
3. Run `npm run db:migrate` only against the intended Neon branch.
4. Verify expected tables, indexes, functions, triggers, and document requirement rows in PostgreSQL catalogs.
5. Configure the Worker runtime with the intended pooled connection URL in `.dev.vars` or Cloudflare secrets.
6. Do not migrate staging or production until development integration tests pass and a release is explicitly approved.

The migration guard rejects Neon hostnames containing `-pooler` for migration commands. It does not print the connection string.
