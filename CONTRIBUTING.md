# Contributing to RENAISSANCE

Thank you for helping improve this repository. Keep changes small, reviewable, and consistent with the approved project direction.

## Before changing files

1. Read the relevant documents in `docs/governance/` and `docs/architecture/`.
2. Confirm that the proposed work is within an explicitly approved scope.
3. Do not infer technology, product boundaries, or implementation authority from placeholder directories.
4. Preserve existing capabilities and documentation unless an approved change explicitly replaces them.

## Change discipline

- Explain the problem and intended outcome.
- Prefer additive, incremental changes.
- Do not add dependencies, paid services, secrets, infrastructure, or production configuration without explicit approval.
- Do not commit, push, merge, release, deploy, or run production migrations without the corresponding explicit authorization.
- Never commit credentials, tokens, private keys, or personal data.

## Review checklist

- [ ] Scope and approval are clear.
- [ ] Existing behavior and files are preserved unless change is approved.
- [ ] Documentation is updated where needed.
- [ ] Validation performed is recorded accurately.
- [ ] Unrun checks are marked `NOT_RUN`; blocked checks are marked `BLOCKED`.
