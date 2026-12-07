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
