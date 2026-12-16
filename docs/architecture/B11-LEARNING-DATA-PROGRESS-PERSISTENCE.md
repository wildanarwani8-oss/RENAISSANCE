# B11 | Learning Data & Progress Persistence

## Delivered
- Added additive PostgreSQL `learning_progress` table with user foreign key, unique (user, experience) scope, constrained status, non-negative step, timestamps and indexes.
- Added Drizzle schema and repository for listing and upserting a learner's progress.
- Added authenticated `GET` and `PUT /api/v1/learning/progress` endpoints.
- Added strict validation: known experience IDs, valid step bounds, completion only at the final step, and UUID internal user IDs.
- Progress is always scoped from the verified principal; clients cannot choose a user ID.
- Learning player restores saved state and reports signed-out, saving, saved, or unavailable states.
- Added tests for fail-closed authentication, user scoping, persistence contracts, validation, completion and reset.

## Security and operational boundaries
- Identity provider registration remains empty by default. No provider adapter or login credentials were added; unauthenticated progress requests return 401.
- The application does not run migrations automatically. Apply `src/db/migrations/0001_learning_progress.sql` only after a database has been provisioned and the migration has been reviewed.
- The progress table references the internal `users.id`; the future identity adapter must resolve verified external identities to that internal UUID before exposing a principal.
- Database access is lazy and only attempted after a verified session is available.
- No database was provisioned, no migration was executed, and no production deployment occurred.

## Verification
CI covers all repository tests, type-checking and Next.js production build. Tests use isolated in-memory stores and do not require production credentials or a live database.
