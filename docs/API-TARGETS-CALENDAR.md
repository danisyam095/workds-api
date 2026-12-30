# Targets and Holiday Calendar API

All endpoints require a valid Better Auth operator session.

## Monthly targets

- `GET /api/v1/targets/monthly?year=2026&month=12`
- `PUT /api/v1/targets/monthly`

Request body:

```json
{ "year": 2026, "month": 12, "targetAmount": "250000000" }
```

There is one current target per year/month. Updating replaces the current amount; target history is not stored.

## Manual holidays

- `GET /api/v1/holidays?from=2026-01-01&to=2026-12-31`
- `POST /api/v1/holidays` with `{ "date": "2026-12-31" }`
- `DELETE /api/v1/holidays/:id`

Holidays are manually maintained. There is no automatic national holiday feed and no holiday name field. Only stored dates are excluded from HKE calculations.
