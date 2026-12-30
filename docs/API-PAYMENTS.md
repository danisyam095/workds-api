# Payment API

All endpoints require a valid Better Auth operator session. Payments are manual reference records only, not official financial transactions.

## POST /api/v1/installments/:id/payments

Request:

```json
{
  "paymentDate": "2026-12-30",
  "amount": "250000",
  "paymentMethod": "TRANSFER",
  "notes": "Pembayaran sebagian"
}
```

Allowed methods: `PRINT_RV`, `OFFICE`, `RETAIL`, `TRANSFER`. Amount must be a positive whole-rupiah integer within PostgreSQL bigint range.

The API locks the parent Contract and installment schedule, calculates the paid total, and rejects an amount above the remaining balance. Multiple partial payments are allowed. The Contract closes as `PAID_OFF` with closure source `PAYMENT` when every installment schedule is fully paid. A closed Contract cannot accept further payments.

## PATCH /api/v1/payments/:id

Updates a recorded payment date, amount, method, or notes. The server locks the parent Contract and installment, prevents overpayment, and recalculates Contract payoff status. A top-up-closed Contract remains final and its historical payments cannot be changed.

## DELETE /api/v1/payments/:id

Deletes a payment reference and recalculates Contract payoff status. A Contract closed by normal payment returns to ACTIVE if deletion makes any installment unpaid. A top-up-closed Contract remains final and cannot be changed.

## GET /api/v1/contracts/:id/payments

Returns each installment, scheduled amount, paid amount, remaining amount, and its payment references.

Errors include `NOT_FOUND`, `CONTRACT_CLOSED`, `INSTALLMENT_ALREADY_PAID`, and `PAYMENT_EXCEEDS_REMAINING`.
