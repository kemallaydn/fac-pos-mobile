# POS-INT-008 | LEG-140 backend-to-mobile source evidence sync | START

| Field | Verified value |
| --- | --- |
| Agent | ChatGPT connected GitHub source API |
| State | STARTED |
| UTC | 2026-11-29T13:04:41.743Z |
| Repo and branch | kemallaydn/fac-pos-mobile / docs/leg-140-backend-source-matrix-sync |
| Mobile main | 8f5d24e09bfa38d1912b573cba251333f772f3a1 (live, branch based at same SHA) |
| Backend main | 7fae1c536e3608c17cad010be017b632b5120d41 (PR #170 merged) |
| Open PRs | 0 mobile before this branch |
| Source acceptance issue | https://github.com/kemallaydn/fac-pos-backend/issues/144 |
| Proven backend PR | https://github.com/kemallaydn/fac-pos-backend/pull/170 |
| Proven backend HEAD / CI | 9584dd76c01e446c6ab1b772b23119f539ecf77d / FAC POS Backend Verify run 46265087259, SUCCESS (503/503 test PASS) |
| Legacy frozen source | read-only mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/network/ServiceBusApi.js |

## Rationale / narrow goal

Backend LEG-140 source-only PR #170 has merged, but the **canonical mobile** `docs/legacy-parity/FEATURE_MATRIX.md` still reports LEG-140 N. Sync the row to P with a precise reference: the only delivered implementation is local, in-JVM read-only PMS `getItem` 4 concurrent / 32 starts per second with UNKNOWN on saturation or pre-interruption. Do not imply provider financial ServiceBus API, distributed rate limit, forced body cancellation or full LEG acceptance. Keep linked backend issue #144 OPEN. Update mobile PROJECT_STATUS and IMPLEMENTATION_PLAN with independently verified backend source + test evidence and still-open staging/security gates. No app TypeScript, React Native UI, Android, API or checkout code changes.

## First actions

1. Commit this unique session record before other docs.
2. Update only canonical matrix, status and plan; ensure matrix row is exact.
3. Create docs-only PR linking full backend issue URL; verify both exact-head mobile CI workflows SUCCESS and mergeability; squash if green. Never claim real device, provider, PSP/TMS/fiscal validation.

## CHECKPOINT | 2026-11-29T13:05:07.651Z | IN_PROGRESS before PR

- Matrix LEG-140 N→P ONLY as verified in-JVM backend source foundation after backend #170 merge and exact-head 503/503 PASS.
- Append-only mobile PROJECT_STATUS and IMPLEMENTATION_PLAN link exact backend commit/run and explicitly retain financial/provider/staging/security blockers.
- This is **docs-only**. No mobile .ts, .tsx, native Android, API or feature flag files changed. Current pre-PR commit `f545b7b7776629eca5fc66adbb0dbe1e441a1271`.
- Local JS, Android, provider and hardware tests NOT RUN; before mobile squash require exact current mobile PR HEAD JavaScript/TS/ESLint/Jest plus source contracts completed SUCCESS, mergeable PR.
- Linked backend LEG issue #144 remains OPEN. NEXT open mobile docs PR, validate and squash only green.
