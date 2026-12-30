# Reports API

All endpoints require a valid Better Auth operator session. Monetary values are decimal strings in whole rupiah. Reports are descriptive facts, not eligibility or quality scores.

## Performance

`GET /api/v1/reports/performance?asOf=2026-12-30`

Returns DTD, MTD, and YTD booked amounts and comparable prior-period values. Actuals use Contract booking date and the final loan amount from the associated Decision, not requested application amount or installment totals.

Monthly target data includes MTD actual, remaining amount, remaining HKE, and required daily amount. HKE counts every calendar day including weekends and excludes only manually registered holidays. Today's date counts unless it is a holiday; when it is a holiday, remaining HKE begins the next calendar day. Daily requirement rounds up to the next Rp500,000. Missing target is returned as null, never as zero.

## RO

`GET /api/v1/reports/ro/:memberId`

Returns available contract history, contract status, final loan amount, installment schedule, payments, outstanding balances, and overdue days based on recorded data. `sixMonthHistoryComplete` is a data-availability indicator, not a score.

## Booking Quality

`GET /api/v1/reports/booking-quality/:contractId`

Returns facts for the first three installments: due dates, scheduled/paid/remaining amounts, payment dates, paid-off status, and delay days. Missing installment records are explicitly marked unavailable. No scoring, classification, threshold, or automated blocking is applied.
