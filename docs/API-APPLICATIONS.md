# Application Submission API

All endpoints require a valid Better Auth operator session. The API is mounted under `/api/v1`.

## GET /api/v1/applications

Returns a paginated list of applications with decision and contract summary. Query parameters: `page` (default 1) and `pageSize` (20, 50, or 100).

## GET /api/v1/applications/:id

Returns the complete immutable application snapshot, decision (if recorded), and contract (if recorded).

## POST /api/v1/applications

Submits an official application from a prospect in `READY_FOR_APPLICATION` state. A prospect can have only one application.

The request is a strict JSON object. Unknown fields are rejected.

```json
{
  "prospectId": "019b0000-0000-7000-8000-000000000001",
  "applicationType": "NEW",
  "applicationSource": "NEW",
  "applicationDate": "2026-12-30",
  "member": {
    "nationalId": "3201000000000001",
    "name": "Nama Anggota",
    "placeOfBirth": "Depok",
    "dateOfBirth": "1990-01-01",
    "gender": "MALE",
    "address": {
      "province": "Jawa Barat",
      "city": "Depok",
      "district": "Beji",
      "village": "Beji",
      "neighborhoodUnit": "001",
      "communityUnit": "002",
      "postalCode": "16421",
      "details": "Alamat KTP"
    },
    "religion": "ISLAM",
    "maritalStatus": "MARRIED",
    "occupation": "Karyawan",
    "phoneNumber": "081234567890"
  },
  "guarantor": {
    "nationalId": "3201000000000002",
    "name": "Nama Penjamin",
    "placeOfBirth": "Depok",
    "dateOfBirth": "1985-01-01",
    "address": {
      "province": "Jawa Barat",
      "city": "Depok",
      "district": "Beji",
      "village": "Beji",
      "neighborhoodUnit": "001",
      "communityUnit": "002",
      "postalCode": "16421",
      "details": "Alamat Penjamin"
    },
    "occupation": "Wiraswasta",
    "phoneNumber": null
  },
  "vehicle": {
    "make": "Honda",
    "model": "Beat",
    "year": 2022,
    "taxDueDate": "2027-06-10",
    "licensePlateNumber": "B 1234 ABC",
    "engineNumber": "MESIN123",
    "chassisNumber": "RANGKA123",
    "vehicleOwnershipCertificateNumber": "BPKB123",
    "vehicleOwnershipCertificateName": "Nama Pemilik",
    "vehicleOwnershipCertificateAddress": "Alamat pada BPKB",
    "invoiceNumber": null,
    "color": "Hitam"
  },
  "residenceAddress": {
    "province": "Jawa Barat",
    "city": "Depok",
    "district": "Beji",
    "village": "Beji",
    "neighborhoodUnit": "001",
    "communityUnit": "002",
    "postalCode": "16421",
    "details": "Alamat domisili"
  },
  "housingStatus": "OWNED",
  "residenceDuration": "4 tahun 8 bulan",
  "guarantorRelationship": "SPOUSE",
  "marketPrice": "18000000",
  "requestedLoanAmount": "12000000",
  "requestedTenorMonths": 24,
  "requestedMonthlyInstallmentAmount": "750000",
  "loanPurpose": "Modal usaha",
  "surveyNotes": "Hasil survey lapangan",
  "currentEmployment": {
    "occupation": "Pedagang",
    "incomeType": "VARIABLE",
    "workplaceName": "Usaha sendiri",
    "workplaceAddress": null,
    "monthlyIncomeAmount": "4000000",
    "employmentDuration": "3 tahun"
  }
}
```

### Application type and source

- `NEW` accepts `NEW`, `PARTNER`, or `REFERRAL`.
- `REPEAT_ORDER` accepts `REPEAT_ORDER`, `TMC`, or `BLAST`.
- `PARTNER` requires `partnerId`; other sources must omit it or send null.
- `REFERRAL` requires `referredMemberId`; other sources must omit it or send null.
- `REPEAT_ORDER` requires `previousContractNumber` and an existing member matching the submitted NIK.

### Atomic business rules

Within one database transaction, the endpoint:
1. Locks the prospect and verifies it is `READY_FOR_APPLICATION` and has no existing application.
2. Validates optional partner/referrer references.
3. Upserts the member by NIK, guarantor by NIK, and vehicle by normalized license plate.
4. Rejects a vehicle already referenced by any recorded contract. Conflicting engine, chassis, BPKB, or member phone unique values abort the transaction.
5. Calculates adjusted market value (HAP), creates the application and typed member/guarantor/vehicle snapshots, and changes the prospect to `AWAITING_DECISION`.

Any failure rolls back all master updates, the application insert, and the prospect status transition. Snapshots remain unchanged when master records are edited later.

### HAP calculation

- Tax date on or after application date: 0% deduction.
- From the day after tax date: 4% deduction.
- Deduction increases by 4 percentage points at each tax-date anniversary, capped at 20%.
- The resulting amount is rounded to the nearest whole rupiah, with 0.50 rounded up.

### Response

Returns HTTP 201:

```json
{
  "success": true,
  "data": {
    "id": "019b0000-0000-7000-8000-000000000003",
    "prospectId": "019b0000-0000-7000-8000-000000000001",
    "applicationDate": "2026-12-30",
    "status": "AWAITING_DECISION"
  }
}
```

### Errors

- 401 `UNAUTHENTICATED`: missing or invalid operator session.
- 409 `PROSPECT_NOT_READY`: prospect is missing or not ready.
- 409 `APPLICATION_ALREADY_EXISTS`: prospect already has an application.
- 409 `VEHICLE_ALREADY_CONTRACTED`: vehicle is already linked to a contract.
- 409 `APPLICATION_DATA_CONFLICT`: a unique member or vehicle identifier conflicts with another record.
- 422 `VALIDATION_ERROR`: invalid or incomplete request.
- 422 `INVALID_PARTNER` / `INVALID_REFERRAL`: referenced record does not exist.
- 422 `REPEAT_MEMBER_REQUIRED`: repeat order NIK must match an existing member.
