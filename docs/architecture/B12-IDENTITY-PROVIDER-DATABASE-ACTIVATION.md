# B12 | Identity Provider & Database Activation

## Implemented
- Supabase Auth password sign-in through the server-side Auth API.
- Server-verified sessions using the Supabase Auth user endpoint, plus JWT issuer, audience and expiry checks.
- HttpOnly, SameSite=Lax cookies; Secure is enabled in production. Session refresh and remote sign-out are supported.
- Login form, session endpoint, and Supabase-backed verifier for learning-progress API requests.
- Health endpoint now reports Supabase configuration.
- Updated the first migration so a fresh database creates the internal users mapping before learning progress. A restricted trigger maps new Supabase Auth users to internal UUIDs. Both application tables enable RLS and have no public Data API policies.

## Required environment
- `SUPABASE_URL`: LYCEUM Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: publishable key for that project. Never use a service-role or secret key in the browser.
- `DATABASE_URL`: PostgreSQL connection string with SSL, stored only in the server runtime secret manager.

See `.env.example` for variable names. Do not commit real credentials or paste them into chat.

## Activation steps still requiring environment access
1. Configure the three environment variables in the non-production runtime.
2. Enable the desired sign-in method in Supabase Auth and create/test a non-production user.
3. Review and apply `src/db/migrations/0001_learning_progress.sql` to the designated non-production Supabase database.
4. Verify login, session refresh, logout, and per-user progress read/write against that database.

## Safety boundary and current verification
- The connected Supabase project was inspected read-only: it is healthy, but currently has no public tables and no migration history.
- No SQL was executed against that project. Its environment classification and runtime secrets are not available here.
- No production deployment occurred.
- Automated CI verifies source contracts, migration ordering/security controls, all repository tests, TypeScript and the Next.js build. Live Auth/database activation remains pending environment configuration and migration application.
