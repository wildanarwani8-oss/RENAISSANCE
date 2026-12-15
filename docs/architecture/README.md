# Architecture Documentation

This directory contains architecture baselines, diagrams, interface contracts, and Architecture Decision Records (ADRs).

## Approved baseline

- Technology baseline (CP-53): TypeScript, Next.js, PostgreSQL, and Drizzle ORM.
- Application architecture: modular monolith with contract-led module boundaries.
- Experience: mobile-first, 2D-first, Indonesian-first.
- Runtime baseline: Node.js 26 LTS for the current application foundation.

## Decisions still open

- Identity provider and authentication protocol.
- Hosting provider and deployment topology.
- Database provisioning and physical topology.
- Storage provider and operational retention.
- Final application/module inventory and detailed contracts.
- AINUN Core technical boundary and AI provider.

## Governance

1. Do not treat placeholder folders as approved product or service boundaries.
2. Record significant decisions as ADRs with context, options, consequences, status, and approval evidence.
3. Mark unvalidated assumptions clearly. Do not describe conceptual compatibility as tested compatibility.
4. Keep production infrastructure, secrets, database provisioning, and migrations outside this foundation increment unless separately planned and authorized.

The approved technology baseline is a design decision, not evidence that database services or production infrastructure have been provisioned.
