# Application Decision API

All endpoints require a valid Better Auth operator session. The API is mounted under `/api/v1`.

## GET /api/v1/applications/:id/decision

Returns the recorded decision for an application. Returns HTTP 404 with `NOT_FOUND` if no decision has been recorded.

## PUT /api/v1/applications/:id/decision

Creates or updates the decision for an application.

Request body for `APPROVED`:

```json
{
  "outcome": "APPROVED",
  "contractNumber": "KONTRAK-001",
  "finalLoanAmount": "15000000",
  "finalTenorMonths": 24,
  "finalMonthlyInstallmentAmount": "900000",
  "firstDueDate": "2027-01-10",
  "notes": null
}
```

Request body for `APPROVED_WITH_CHANGES` uses the same final-value fields and requires non-empty `notes` explaining the changes.

Request body for `REJECTED` or `CANCELED`:

```json
{
  "outcome": "REJECTED",
  "notes": "Alasan keputusan"
}
```

Rules:
- One decision per application. An approved decision may be updated until a contract is recorded.
- `REJECTED` and `CANCELED` decisions are final.
- Any decision is locked after a contract is recorded.
- Approved outcomes require unique contract number, positive final amount, positive tenor, positive installment, and first due date on day 1–24.
- Non-approved outcomes do not accept contract/final financing fields; the database stores those fields as null.
- Notes are required for `APPROVED_WITH_CHANGES`, `REJECTED`, and `CANCELED`. Notes are optional for `APPROVED`.
- Before saving, every active required `APPLICATION` document slot must have at least its configured minimum number of active documents. Missing slot codes are returned in `error.details.missingSlots`.
- The application row is locked during the transaction to serialize concurrent decision writes.
- `REJECTED` transitions its prospect to `COMPLETED`; `CANCELED` transitions its prospect to `CANCELED`.
- Monetary values are serialized as decimal strings to preserve whole-rupiah bigint precision.

## Errors

- 401 `UNAUTHENTICATED`: missing or invalid operator session.
- 404 `NOT_FOUND`: application or decision does not exist.
- 409 `DECISION_LOCKED`: decision is final or contract already exists.
- 409 `APPLICATION_DOCUMENTS_INCOMPLETE`: one or more required application document slots are incomplete.
- 422 `VALIDATION_ERROR`: invalid request body or date.
