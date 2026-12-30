# Database Schema

## Source of truth

The Drizzle definitions under `src/db/schema` model the 22 application tables from the audited source specification. They describe table columns, PostgreSQL enums, ordinary foreign keys, unique constraints, and a portion of the check/index rules.

This is a fresh schema for the new Neon database. It does not copy or import operational rows from the old application.

## Table inventory

- Authentication: users, sessions, accounts, verifications, rate_limits.
- Prospecting: prospects, follow_ups.
- Master data: members, guarantors, partners, vehicles.
- Applications: applications, application_decisions.
- Financing: contracts, installment_schedules, payments.
- Targets and calendar: monthly_targets, holidays.
- Documents: documents, document_requirements, document_attachments, document_audit_events.

## Important limitations

The Drizzle table definitions are not the complete database enforcement layer yet. The source specification also requires PostgreSQL triggers and functions for append-only follow-ups, document requirement identity protection, document replacement-cycle validation, document purge timestamps, payment over-allocation prevention and contract-status recalculation, plus additional lifecycle and immutability rules.

Those trigger/function migrations must be authored and reviewed before the database can be considered production-ready. Do not assume a rule is enforced merely because it appears in a workflow document.

## IDs and money

- Domain IDs are UUIDv7 generated in the application using `createUuidV7()`.
- Better Auth IDs are text values generated using the same UUIDv7 generator.
- Money uses whole IDR bigint values. The current Drizzle declarations use JavaScript number mode where values are expected to remain within safe integer bounds; validate this assumption at the API boundary. If any monetary amount may exceed `Number.MAX_SAFE_INTEGER`, switch those columns to bigint mode and serialize them explicitly.
- Business dates are PostgreSQL `date`; audit timestamps are `timestamptz`. Better Auth adapter timestamps use timestamp without time zone as specified by the adapter schema.

## Migration workflow

1. Review the generated SQL before applying it.
2. Use a disposable PostgreSQL database or isolated Neon development branch.
3. Apply and test schema and trigger migrations there first.
4. Verify the resulting constraints and triggers from PostgreSQL catalogs.
5. Do not apply migrations to production without an explicit release decision.

The initial schema migration has not yet been generated or applied to Neon.
