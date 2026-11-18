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

## POS-INT-003 mobile backend client (2026-11-18)
- Branch: `feat/pos-int-003-readonly-client-20261118`; actual source-only implementation of shipped backend v1 ping and auth/me HTTP client; no invented financial routes.
- `src/infrastructure/http/PosApiClient.ts`: HTTPS + explicit loopback dev guard, GET-only, 401/403 separation, fail-closed DTO parsing, abort timeout and no automatic retries.
- `tests/pos-api-client.test.mjs`: locally executed 11/11 passing Node v22.16.0 `--experimental-strip-types --test` tests; `tsc -p tsconfig.contracts.json` passed with TypeScript 5.8.3.
- New source-only GitHub Actions workflow requires a compatible `fac-pos-mobile` self-hosted runner. CI result must be checked separately.
- `scripts/bootstrap-react-native.sh` pins official community CLI v20.2.0 and React Native 0.88.1 but was NOT executed because this isolated shell lacks npm registry access and Node 24. Native Android/iOS files, package lock, APK, device and integration tests are NOT present.
- Payment/provider operations remain unopened; auth/me is not live-verified with any bearer token. No vendor or legacy secrets copied.
- NEXT: POS-MOB-001 generate genuine CLI project and lockfile on connected Mac/runner; Android debug smoke; POS-MOB-002 runner; POS-MOB-004 backend auth integration.
