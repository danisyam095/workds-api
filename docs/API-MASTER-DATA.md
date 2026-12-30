# Master Data API

All endpoints require a valid Better Auth session. No hard-delete endpoint is provided for master records; historical application references must remain valid. All list endpoints support `page` (default 1) and `pageSize` (20, 50, or 100; default 20), and return pagination metadata.

## Shared response

Success responses use `{ success: true, data }`. List responses also include `pagination`. Validation errors return HTTP 422 with `VALIDATION_ERROR`. Missing IDs return HTTP 404 `NOT_FOUND`.

## Members

- `GET /api/v1/members?q=&page=&pageSize=`: search name, NIK, or phone.
- `POST /api/v1/members`: create.
- `GET /api/v1/members/:id`: detail.
- `PATCH /api/v1/members/:id`: update supplied fields.

Required fields: `nationalId` (16 digits), `name`, `placeOfBirth`, `dateOfBirth` (YYYY-MM-DD), `gender` (MALE/FEMALE), all eight address fields, `religion`, `maritalStatus`, `occupation`, and `phoneNumber`. `isBlacklisted` is optional and defaults false. NIK and phone are unique. Phone input accepts common Indonesian formats and is stored as E.164 +62. Blacklist is informational and does not block prospect or application workflows.

## Guarantors

- `GET /api/v1/guarantors?q=&page=&pageSize=`: search name, NIK, or phone.
- `POST /api/v1/guarantors`: create.
- `GET /api/v1/guarantors/:id`: detail.
- `PATCH /api/v1/guarantors/:id`: update supplied fields.

Required: 16-digit `nationalId`, name, place/date of birth, eight address fields, and occupation. Phone is optional, non-unique, and normalized to E.164 +62 when supplied. NIK is unique.

## Partners

- `GET /api/v1/partners?q=&page=&pageSize=`: search name, NIK, or phone.
- `POST /api/v1/partners`: create.
- `GET /api/v1/partners/:id`: detail.
- `PATCH /api/v1/partners/:id`: update supplied fields.

Required: name and eight address fields. NIK, phone, WhatsApp, bank name, account holder, bank account number, and notes are optional. NIK is 16 digits when supplied. Phone and WhatsApp are normalized to E.164 +62 when supplied. These optional values are not unique.

## Vehicles

- `GET /api/v1/vehicles?q=&page=&pageSize=`: search plate, make, model, or BPKB holder.
- `POST /api/v1/vehicles`: create.
- `GET /api/v1/vehicles/:id`: detail.
- `PATCH /api/v1/vehicles/:id`: update supplied fields.

Required: make, model, four-digit year, tax due date (YYYY-MM-DD; February 29 is rejected), license plate, engine number, chassis number, BPKB number, BPKB holder name, and BPKB address. Invoice number and color are optional. License plate is uppercased and whitespace removed. License plate, engine number, chassis number, and BPKB number are unique.

## Error handling

Unique conflicts return HTTP 409:
- `DUPLICATE_MEMBER_IDENTITY`: member NIK or phone is already used.
- `DUPLICATE_GUARANTOR_NIK`: guarantor NIK is already used.
- `DUPLICATE_VEHICLE_IDENTIFIER`: plate, engine, chassis, or BPKB number is already used.

All master records use UUIDv7 IDs. Monetary values are not part of these master entities. Timestamps are returned as ISO 8601 strings and business dates as YYYY-MM-DD.
