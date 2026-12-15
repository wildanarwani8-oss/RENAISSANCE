# B6 — AINUN Core Foundation

Status: provider-neutral orchestration contracts and a fail-closed tool authorization gate are implemented. No live agent provider or tool execution adapter is connected.

## Responsibility

AINUN Core is LYCEUM's orchestration layer. It receives an objective, coordinates approved agents and tools, tracks run state, and returns results to the calling application. It is not the CEO, does not own product data, and cannot grant itself additional privileges.

## Contracts

- Agent tasks and runs have stable IDs and explicit lifecycle states.
- Agent runtime is provider-neutral behind the `AgentRuntime` contract.
- Tool capabilities are explicit grants scoped to agent, tool, action, resource, and expiry.
- Tool invocations carry run and request IDs for traceability.

## Execution boundary

The authorization gate denies calls when a grant is missing, mismatched, or expired. Read-only calls may proceed with a matching capability. Write, external, destructive, financial, and production-risk calls require a trusted approval record from the CEO.

Approval is bound to the exact run, agent, tool, action, resource, and request ID, and must be unexpired. Approval records must be retrieved from a trusted server-side store. An agent or browser must never be allowed to submit its own approval record.

This is a policy primitive, not a complete approval workflow. Persistent approval storage, cryptographic actor verification, audit persistence, tool adapters, and provider integration remain future work.

## Explicitly not included

- No AI model/provider selected or connected.
- No autonomous shell, repository, deployment, payment, or production access.
- No credentials, API keys, or secrets committed.
- No background worker or live agent execution.
- No self-approval or privilege escalation by agents.

## Verification boundary

Unit tests cover capability matching, expiry, CEO approval requirements, and approval binding. CI type-check and application build remain the repository verification gates. No live provider or production execution is claimed.
