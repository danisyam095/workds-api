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

## GET /api/v1/contracts/:id/payments

Returns each installment, scheduled amount, paid amount, remaining amount, and its payment references.

Errors include `NOT_FOUND`, `CONTRACT_CLOSED`, `INSTALLMENT_ALREADY_PAID`, and `PAYMENT_EXCEEDS_REMAINING`.
