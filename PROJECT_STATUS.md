# Project status

Date: 2026-11-15
Branch: chore/pos-001-bootstrap
Phase: POS-MOB-000 governance and migration analysis
Reference: mobile-sales-new main @ 6e58d67e28e2383cfb5152a43b7ae5d874d92718

## Implemented in this branch
- Scope, agent conventions, architecture, business rules, legacy API inventory, UI and device SDK migration plan.
- No production signing keys or external API credentials copied.

## NOT VERIFIED / pending
- RN CLI native project has NOT yet been generated.
- No functional Android or iOS build, no tests, no hardware/simulator validation.
- CI runner not registered for this repository.
- Third-party POS SDK compatibility and licensing unknown.
- No backend integrated; no real payments.

## Next
POS-MOB-001: generate pinned RN CLI project and establish emulator smoke build. POS-INT-001: collect safe DTO and UI fixtures from legacy. POS-MOB-002: runner and CI.
