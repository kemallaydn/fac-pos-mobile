# POS-INT-008 | LEG-141 backend source proof sync into canonical mobile matrix | START

| Field | Verified source |
| --- | --- |
| Agent / tool | ChatGPT via connected GitHub source API |
| Status | STARTED |
| UTC | 2026-11-29T13:34:39.102Z |
| Repo / branch | kemallaydn/fac-pos-mobile / docs/leg-141-first-actor-source-proof-sync |
| Mobile main | 30117c5dba8a84a007316ab3702854ef537961be (backend #171-independent mobile #219 already merged; branch based here) |
| Backend main | 2fdae10f77fd6eab67859255a729ce3dda98cdb6 (after #171 MERGED) |
| Open PRs | Backend #172 (test-only LEG-145) in progress, Mobile 0 before this docs branch |
| Backend source PR | https://github.com/kemallaydn/fac-pos-backend/pull/171 |
| Exact backend CI proof | Backend PR HEAD 7cae2331f9b54a1617f1022c24f24b85c28e83c4; FAC POS Backend Verify run 46266193201 SUCCESS, Java25/Maven/PostgreSQL16 Testcontainers 506 tests/0 failures/errors/skips |
| Tracking issue | https://github.com/kemallaydn/fac-pos-backend/issues/145 (LEG-141; keep OPEN) |
| Frozen read-only legacy | mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/network/TransactionService.js |

## Scope and verified rationale

The backend delivered **only** internal, default-OFF `SaleIdempotencyService.reserve` protection: merchant-scoped unique client transaction UUID and immutable first actor store/terminal/digest already existed, now every duplicate reservation response checks first server-authorized actor, persisted tenant/transaction ID/RESERVED state/row ID, rejects another cashier even at same store+terminal+document digest. No public checkout, verified provider payment, restart-safe device UUID, reconciliation handover or terminal/fiscal E2E was implemented. The canonical mobile 145-row matrix still says LEG-141 N and must reflect only this partial-source P.

## Docs-only plan

- Change only `docs/legacy-parity/FEATURE_MATRIX.md` LEG-141 N→P plus append evidence and exact backend tested run link.
- Append source-truth to Mobile `PROJECT_STATUS.md` and `IMPLEMENTATION_PLAN.md`. Do not modify app runtime, API, native module, financial flow or auth.
- Keep linked backend issue #145 OPEN and do not infer full LEG-141 acceptance or actual device/provider coverage.
- Source GitHub tool cannot execute local Node or Android; require **both exact-current-mobile-PR-HEAD** JavaScript/TS/ESLint/Jest and source contracts runs completed SUCCESS, mergeable PR before squash.
- Keep independent Backend #172 LEG-145 test-only PR and its CI separate.

## NEXT
1. Commit this START before touching other files.
2. Sync matrix/status/plan, checkpoint and create docs-only PR.
3. Recheck exact HEAD CI, merge only successful, leave bounded handoff.

## DURING checkpoint | 2026-11-29T13:35:07.227Z | Docs committed, pending PR

- Canonical `docs/legacy-parity/FEATURE_MATRIX.md` LEG-141 N→P, **only** backend source proof. Links backend merged PR #171, tested exact HEAD, Java25/Postgres16 CI 506/506 PASS and explicit remain-open backend issue #145. No claim full financial/provider/device parity.
- Append-only Mobile `PROJECT_STATUS.md` and `IMPLEMENTATION_PLAN.md` reference same source and emphasize no runtime mobile changes, no provider/PSP/TMS/fiscal or actual Android UUID crash/handover acceptance.
- Only 4 docs including this session; no TypeScript/Java/native code or API DTO/flag. Pre-PR commit `c8a3ba10d982c4cac9694255581f56d3ca85453c`. Node/Jest/Android local tests NOT RUN, require exact-head JS+source CI.
- Parallel backend test-only LEG-145 #172 HEAD 1819d2d0d6c799458ae015e4ce2fa264dffb556d and Backend Verify #46268097261 were IN_PROGRESS at last check; independent, do not conflate CI gates.
- NEXT: create mobile docs PR; wait exact HEAD both CI successes and mergeable before squash; preserve backend #145 OPEN.
