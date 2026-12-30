# Feature-Based Architecture

Workds API follows a Feature-Based Modular Monolith. All business capabilities are deployed together as one Cloudflare Worker and share one PostgreSQL database.

## Current composition

`src/features/index.ts` is the feature composition registry. It exposes the feature routers consumed by `src/app.ts`. This centralizes route composition while preserving endpoint paths and existing implementation behavior.

## Target module layout

```text
src/
├── features/
│   ├── prospects/
│   ├── applications/
│   ├── decisions/
│   ├── members/
│   ├── guarantors/
│   ├── partners/
│   ├── vehicles/
│   ├── contracts/
│   ├── payments/
│   ├── documents/
│   ├── targets/
│   └── reports/
├── auth/                 # Better Auth integration
├── db/                   # Drizzle client, schema, migrations
├── http/                 # Cross-cutting HTTP middleware
├── env.ts                # Worker bindings
├── app.ts                # Composition root and global middleware
└── index.ts              # Cloudflare Worker entry point
```

## Module responsibilities

- Each feature owns its route handlers, request validation, application orchestration, and feature-specific types.
- Feature services contain business rules and transaction orchestration; repositories encapsulate reusable persistence queries where that separation adds value.
- Shared schema and migrations remain in `src/db` as the single source of truth for relational constraints.
- Authentication, database lifecycle, Worker bindings, and operator middleware remain cross-cutting infrastructure.
- Feature modules must not change public API contracts or bypass existing transaction and lifecycle invariants.

## Refactoring sequence

1. Centralize feature-router composition (current step).
2. Move each route implementation into its matching `src/features/<feature>/` folder and update imports.
3. Extract services and repositories only where there are meaningful boundaries.
4. Add unit and integration tests around business invariants before changing internal behavior.

This is a structural refactor. It does not require database migrations, data movement, endpoint renaming, or a microservices split.
