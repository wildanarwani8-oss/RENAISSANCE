# Architecture

Architecture decision and implementation notes for LYCEUM.

- [Application Build Foundation](./BUILD-FOUNDATION.md)
- [Identity & Security Foundation](./IDENTITY-SECURITY-FOUNDATION.md)
- [Data & API Foundation](./DATA-API-FOUNDATION.md)
- [AINUN Core Foundation](./AINUN-CORE-FOUNDATION.md)

The architecture follows a modular monolith with explicit module ownership and contract-led integration. Production infrastructure and provider integrations remain gated by separate readiness and authorization checks.

- [Stage 3 CP02 — Android Identity Boundary](./STAGE-3-CP02-ANDROID-IDENTITY-BOUNDARY.md)
