# Feature-Based Architecture

Workds API uses a Feature-Based Modular Monolith. Business capabilities are grouped by domain under `src/features`, deployed together as one Cloudflare Worker, and share one PostgreSQL database.

## Source layout

```text
src/
├── features/
│   ├── prospects/routes.ts
│   ├── applications/routes.ts
│   ├── decisions/routes.ts
│   ├── members/routes.ts
│   ├── guarantors/routes.ts
│   ├── partners/routes.ts
│   ├── vehicles/routes.ts
│   ├── contracts/routes.ts
│   ├── payments/routes.ts
│   ├── documents/routes.ts
│   ├── targets/routes.ts
│   ├── reports/routes.ts
│   └── index.ts
├── auth/                 # Better Auth integration
├── db/                   # Drizzle client, schema, migrations
├── http/                 # Cross-cutting HTTP middleware
├── env.ts                # Worker bindings
├── app.ts                # Composition root and global middleware
└── index.ts              # Cloudflare Worker entry point
```

## Module boundaries

- Each feature owns its route handlers and feature-specific validation and orchestration.
- Feature-specific business logic can be extracted into `service.ts`; reusable persistence operations into `repository.ts`; request schemas into `validation.ts` as modules grow.
- Shared relational schema and migrations remain in `src/db` as the single source of truth for constraints and transaction boundaries.
- Authentication, database lifecycle, Worker bindings, and operator middleware remain cross-cutting infrastructure.
- `src/features/index.ts` is the composition registry. `src/app.ts` mounts feature routers and owns global middleware only.
- Feature modules must preserve public API contracts and must not bypass transaction and lifecycle invariants.

## Refactor scope

All existing business route implementations have been moved from `src/routes` into their corresponding feature folders. Route paths, request/response contracts, schema, migrations, and business rules are unchanged. This is a structural refactor; it does not require data movement or microservices.
