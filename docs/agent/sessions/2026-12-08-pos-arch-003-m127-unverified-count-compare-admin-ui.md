# POS-ARCH-003 M1.27 | Manual unverified store count comparison UI (mobile)

State: STARTED 2026-12-08 UTC. Actor: connected GitHub ChatGPT, no local checkout.
Repo: kemallaydn/fac-pos-mobile; branch: feat/pos-arch-003-m127-unverified-count-compare-admin-ui; main at start: d9cbe1249b9ca3132c71a9591068ba383cd0b02f. Backend main: ea8a5da90b64f7046594445e41f68d3809f52572.
Live open PR: 0 backend, 0 mobile at START. Backend B1.25 #249 exact full Testcontainers PR CI PASS and merged; backend main postmerge CI #47918455117 IN_PROGRESS. Mobile M1.26 #358 exact JS/Source CI both SUCCESS and merged; mobile main postmerge JS #47918496392 and Source #47918496504 SUCCESS. Ops incident #250 not yet closed (backend main CI pending).
Linked partial epics mobile #327 and backend #178; external legal/certification #207 remains OPEN.

Scope: Extend the privileged InternalStockObservationPanel manager-only read-only preview with voluntary selection of two loaded unverified historical observations, using already merged compareInternalStockObservations transport. Exact same merchant/store/product/proposed-unit and distinct IDs checked before query. Request only on explicit Compare press, and on success verify all response identifiers and both immutable atom counts match selected rows before rendering clearly labeled ONAYSIZ signed difference. Never change stock balance, basket, unit approval, sale, price, reserve or payment. Default backend flag stays OFF and errors fail closed. Protect session/token/context/store/role/list refresh/background/epoch and old callback actions.
No new backend schema/API/routing/provider/migrations. Tests with React Native Jest renderer including normal, negative, delayed and double press, denied/feature-OFF. No local Node/Android/device/staging/merchant acceptance; require mobile exact-head TS/ESLint/Jest/HTTPS plus Source Contracts CI completed SUCCESS before SHA-locked squash.
NEXT: implement component and Jest, mount into existing manager list, status+session checkpoint, open PR, monitor CI.

## CHECKPOINT | IN_PROGRESS | 2026-12-08

- UI first commit `9991257c0e271b2043cf3d7343a8b223342f29aa`: `InternalStockObservationComparisonPanel.tsx`, mounted only after loaded privileged historical rows in existing `InternalStockObservationPanel.tsx`.
- This commit adds new Jest component tests (light/dark, manual 200, cashier/auditor/expired, different product/unit, wrong response quantity/product/unit, A→B→A, stale selection/callback, duplicate press, feature OFF 404, denied 403, replaced history). Old callback selection intents checked. Updates PROJECT_STATUS with strict default-OFF boundaries.
- No local Node/TS/ESLint/Jest/Android/staging/device tests RUN. Require exact HEAD full JavaScript and source contracts CI success before merge. Source-only static review performed; backend feature stays OFF.

## CI repair | 2026-12-08

- Old exact PR HEAD `60025ea09d4062f278af8b5b61a65cdc344e3d1d` JS workflow [#47919765893](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47919765893) **FAILURE**: TypeScript PASS; ESLint 2 errors, both local `react-hooks/exhaustive-deps` about mutating `epoch.current` / `intent.current` inside unmount cleanup. Jest and HTTPS skipped, so no test outcome. Source Contracts run #47919765830 queued at diagnosis.
- Fixed ONLY unmount cleanup to revoke via `mounted.current=false` plus fresh `scopeRef.current`; stale callbacks and late async results check both and cannot repopulate any view. Removed nonessential cleanup counter mutations; normal selection/background/session epoch invalidations unchanged.
- New Jest verifies pending promise resolving after unmount has no second request. No finance/provider/stock authority or backend changes. NEW exact-head both mobile full workflows SUCCESS required before merge. No local Android/staging/device acceptance.

## Same-render duplicate callback guard | 2026-12-08

- Static review after CI-repair found a genuine race: `canCompare` is calculated during render, so an old onPress callback can still hold `true` even after the first request sets `pending.current = true` synchronously. The existing double-tap Jest test would catch this when Jest runs (original CI failed at ESLint before Jest).
- Fixed in new source commit by reading live `pending.current` inside `compare()` admission as well as the rendered `canCompare`. This guarantees only one request per selection even when the exact same old callback is invoked repeatedly before a React re-render. No UI finance/stock effects; default OFF and all scope guards remain.
- Previous head `ba5993ab1c55577ca55f5e13267c40512855c3a7` JS/Source runs may still be pending; do not use them to authorize merge. Need NEW current exact HEAD both workflows SUCCESS and Jest regression.

## Nested Jest test syntax repair | 2026-12-08

- The pre-duplicate-lock Jest run on HEAD `ba5993ab1c55577ca55f5e13267c40512855c3a7` [#47920066254](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47920066254) had TS/ESLint SUCCESS and Jest 1309/1311 PASS (100 suites pass), 2 failures in the new panel test: repeated same-render callback caused 3 instead of 1 compare requests (runtime guarded by subsequent `c640f3ef9e4bb42716ef54b3b024c63e7d9b0d17`) and mistakenly nested `test(...unmount...)` inside preceding `test(...replacing history...)` due to a missing `});`.
- This commit repairs **test nesting only**, moving the closing test `});` before the new unmount test and removing the stray final closure. The pending-request lock remains in production UI. No new API or financial state. Previous run cancelled when source updated; no green exact HEAD claim.
- NEW head both full JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts must be completed SUCCESS prior squash merge. Real Android/staging/physical device NOT RUN.
