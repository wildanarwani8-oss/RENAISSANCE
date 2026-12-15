# B3 — Application Foundation

Status: B3 application shell verified by CI. B4 identity/security foundation added on the same working branch; see IDENTITY-SECURITY-FOUNDATION.md.

## Approved baseline

- Framework: Next.js App Router
- Language: TypeScript
- Runtime line: Node.js 26 LTS
- Database direction: PostgreSQL
- ORM direction: Drizzle ORM (stable 0.45 line)
- Architecture: modular monolith, contract-led module boundaries
- Experience: mobile-first, 2D-first, Indonesian-first

## Current implementation scope

This increment establishes the web application shell only:

- Root layout and metadata
- Responsive LYCEUM entry screen
- TypeScript compiler configuration
- Next.js configuration
- Node.js runtime declaration
- CI build and type-check gate

## Explicitly not implemented

- Database connection, schema, or migrations
- Authentication or authorization provider
- User accounts, personal data, or production secrets
- Hosting provider or production environment
- AI provider integration or AINUN execution boundary
- Academic workflows, learning records, payments, or media processing

## Boundary rules

1. Application modules must communicate through explicit contracts.
2. No module may directly mutate another module's owned data.
3. Secrets must never be committed to the repository.
4. Database provisioning and migrations require a separate technical plan and backup/recovery controls.
5. No production deployment is part of this increment.

## Verification

The GitHub Actions workflow runs dependency installation, TypeScript checking, and a Next.js production build. Passing CI is evidence for this foundation only, not for application feature completeness or production readiness.
