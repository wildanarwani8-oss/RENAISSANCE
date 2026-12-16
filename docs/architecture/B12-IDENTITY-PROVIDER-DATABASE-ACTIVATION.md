# B12 | Identity Provider & Database Activation

## Implemented
- Supabase Auth password sign-in through the server-side Auth API.
- Server-verified sessions using the Supabase Auth user endpoint, plus JWT issuer, audience and expiry checks.
- HttpOnly, SameSite=Lax cookies; Secure is enabled in production. Session refresh and remote sign-out are supported.
- Login form, session endpoint, and Supabase-backed verifier for learning-progress API requests.
- Health endpoint now reports Supabase configuration.
- Updated the first migration so a fresh database creates the internal users mapping before learning progress. A restricted trigger maps new Supabase Auth users to internal UUIDs. All five public application tables (`users`, `organizations`, `organization_memberships`, `audit_events`, `learning_progress`) have RLS enabled. Direct table privileges were revoked from `PUBLIC`, `anon`, and `authenticated`; default table grants for the `postgres` migration role were also revoked.

## Required environment
- `SUPABASE_URL`: LYCEUM Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: publishable key for that project. Never use a service-role or secret key in the browser.
- `DATABASE_URL`: PostgreSQL connection string with SSL, stored only in the server runtime secret manager.

See `.env.example` for variable names. Do not commit real credentials or paste them into chat.

## Activation status
- Applied `0000_data_api_foundation` and `0001_learning_progress` to the CEO-designated non-production Supabase project.
- Confirmed all five public application tables exist, are empty, and have RLS enabled.
- Confirmed migration records `0000` through `0003` exist, all five tables are empty, RLS is enabled, and direct table grants to `anon`/`authenticated` are zero.
- Confirmed the Auth user trigger is active. Supabase security/performance/health checks complete; remaining notices are informational (RLS tables intentionally have no public policies, and unused indexes are expected before data exists).
- Future application schema migrations must continue using the `postgres` migration role so the locked-down default privileges remain in effect.
- Live login and progress round-trip remain pending runtime configuration and a non-production test account.

## Remaining runtime steps
1. Configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and server-only `DATABASE_URL` in the chosen non-production hosting environment.
2. Enable the desired sign-in method in Supabase Auth and create/test a non-production user.
3. Verify login, session refresh, logout, and per-user progress read/write against that database.

## Safety boundary and current verification
- The connected Supabase project was inspected read-only: it is healthy, but currently has no public tables and no migration history.
- The project was explicitly designated by the CEO for non-production testing. Database migrations were applied there only. Runtime hosting and database password credentials are not available through the connected tools.
- No production deployment or production database change occurred.
- Automated CI verifies source contracts, migration ordering/security controls, all repository tests, TypeScript and the Next.js build. Live Auth/database activation remains pending environment configuration and migration application.
