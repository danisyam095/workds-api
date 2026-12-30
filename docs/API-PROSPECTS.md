# Prospect and Follow-up API

All routes in this document require a valid Better Auth session. Web uses the session cookie; Android/Desktop use the configured Bearer session token. The API is mounted under /api/v1/prospects.

## GET /api/v1/prospects

Lists prospects. Defaults to status ACTIVE and page size 20.

Query parameters:
- status: ACTIVE, READY_FOR_APPLICATION, AWAITING_DECISION, COMPLETED, CANCELED.
- q: partial match against name and normalized phone number.
- unit: case-insensitive contains match against unit description.
- method: CHAT, PHONE, VISIT.
- outcome: INTERESTED, READY_TO_APPLY, NOT_INTERESTED, CONSIDERING, NEGOTIATING, UNREACHABLE, CANCELED.
- page: integer >= 1.
- pageSize: 20, 50, or 100.

The total count applies status and q. method/outcome must match the same follow-up row. Rows are ordered by createdAt descending, then ID descending.

## POST /api/v1/prospects

Creates an ACTIVE prospect.

Request JSON:
- name: required, 1–150 characters.
- phoneNumber: required; accepts common Indonesian input forms and stores E.164 +62.
- address: optional, max 500 characters.
- unitDescription: optional, max 150 characters.
- plannedLoanAmount: optional non-negative whole IDR integer or decimal string.
- notes: optional, max 2,000 characters.

A phone number already used by a non-terminal prospect returns HTTP 409 ACTIVE_PHONE_CONFLICT.

## GET /api/v1/prospects/:id

Returns the prospect and its append-only follow-up timeline, newest first.

## PATCH /api/v1/prospects/:id

Updates editable prospect fields only. The status field is not accepted. Only ACTIVE and READY_FOR_APPLICATION prospects can be edited. Terminal prospects return HTTP 409 PROSPECT_TERMINAL.

## POST /api/v1/prospects/:id/follow-ups

Appends a follow-up and applies the corresponding prospect status transition in the same database transaction.

Request JSON:
- followUpDate: optional YYYY-MM-DD, defaults to today in Asia/Jakarta; future dates rejected.
- method: CHAT, PHONE, or VISIT.
- outcome: INTERESTED, READY_TO_APPLY, NOT_INTERESTED, CONSIDERING, NEGOTIATING, UNREACHABLE, or CANCELED.
- nextFollowUpDate: optional YYYY-MM-DD; today or a future date.
- notes: optional, max 2,000 characters.

The follow-up is append-only; there are no edit/delete endpoints. The database trigger also rejects UPDATE and DELETE.

Status transitions:
- READY_TO_APPLY -> READY_FOR_APPLICATION.
- NOT_INTERESTED, CONSIDERING, or NEGOTIATING while READY_FOR_APPLICATION -> ACTIVE.
- CANCELED -> CANCELED.
- Other outcomes do not change status.

Only ACTIVE and READY_FOR_APPLICATION prospects accept follow-ups. The insert and status transition are atomic.

## Error codes

- 401 UNAUTHENTICATED: missing/invalid session.
- 404 NOT_FOUND: prospect does not exist.
- 409 ACTIVE_PHONE_CONFLICT: phone number is already used by an active prospect.
- 409 PROSPECT_TERMINAL: operation is not allowed for a terminal prospect.
- 422 VALIDATION_ERROR: request data is invalid.
