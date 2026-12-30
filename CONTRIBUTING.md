# Contributing to RENAISSANCE

## Governance

RENAISSANCE is currently developed as a Founder-focused Personal Edition within LEGIUM | IX / LYCEUM | IX. The Founder is the final approver for product and architecture decisions.

Work must follow the scope explicitly approved for the relevant checkpoint or task. A general approval to research or prepare a plan is not permission to modify code, install dependencies, alter databases, or change repository state.

## Change authorization

Before making a change, record:

1. The exact task and intended outcome.
2. The files, directories, services, or resources in scope.
3. The allowed operations (for example: documentation edit, code change, dependency installation, or test execution).
4. The validation expected and evidence to be reported.
5. Explicit exclusions.

If work needs to exceed the approved scope, stop and request a new, specific approval.

## Git and repository rules

- Preserve existing Git history and branches unless the Founder separately authorizes a specific operation.
- Use a task-specific branch for scoped work; do not use `main` as a working branch.
- Do not commit or push unless the Founder explicitly authorizes the commit/push for the named scope.
- Do not merge pull requests, rewrite history, force-update refs, or delete branches without separate explicit authorization.
- Keep changes minimal and limited to approved paths.
- Do not include generated files, secrets, credentials, personal data, or unrelated formatting changes.
- Report the branch, base commit, changed files, commit SHA (if authorized), and validation results.

## Production and data safety

The following are prohibited unless separately and explicitly authorized by the Founder:

- Production deployment or release.
- Production database migrations, writes, deletion, restoration, or provider failover.
- Changes to live credentials, account security, or critical infrastructure.
- Merge to the default branch.

Prefer read-only inspection and isolated test environments. Never place secrets in source control, logs, documentation, or test fixtures.

## Architecture boundaries

- Keep database, backend, and storage integrations behind provider-neutral contracts.
- Do not introduce a provider-specific dependency into the baseline without an approved decision.
- Cloudflare D1 is currently a test candidate only; it is not a production database selection.
- Keep the Web and Android clients aligned through shared contracts and versioned API/sync behavior.
- Treat AINUN Core as an independent optional integration. Do not copy, reimplement, or couple to its internals; integrate only through an agreed contract.
- Do not reintroduce excluded legacy components or services into the new baseline without explicit review and approval.

## Quality and evidence

For every task:

- Run only the checks authorized and available for the task.
- Distinguish code review from executed tests.
- Record exact commands and outcomes when tests are run.
- Do not claim a feature, test, security property, or release is complete without evidence.
- Use status labels consistently: `VERIFIED`, `PARTIALLY_VERIFIED`, `PROPOSED`, `NOT_VERIFIED`, `NOT_RUN`, and `BLOCKED`.

## Contribution workflow

1. Confirm the approved scope and target branch.
2. Inspect the relevant files and existing conventions.
3. Make only the authorized changes.
4. Review the diff for scope and secret leakage.
5. Run the approved validation.
6. Report results and wait for any additional approval required for merge, deployment, or Production operations.
