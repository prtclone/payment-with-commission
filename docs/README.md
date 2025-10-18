Docs

This directory collects planning artifacts for the commission contract project.

- Abstract: high-level UX, data flow, on-chain transactions
- Requirements: functional, non-functional, security, administration
- Open Questions: items requiring client decision/sign-off
- Architecture: system and contract design (to be refined post sign-off)
- Milestones: phased delivery plan and task IDs

Index:

- ./abstract.md
- ./requirements.md
- ./open-questions.md
- ./architecture.md
- ./milestones.md

Sign-off protocol:

1. Client reviews `abstract.md` and `requirements.md`.
2. Client answers `open-questions.md`.
3. Scope is locked for the next milestone; we proceed to implementation and tests.

Permit2 (optional)

- Deploys do not require a Permit2 address. If `PERMIT2_ADDRESS` is unset, deployment proceeds and the Permit2 path remains disabled.
- You can enable Permit2 later via the owner-only function `setPermit2(address)`, or enable it during deployment by setting `PERMIT2_ADDRESS` in the environment.


