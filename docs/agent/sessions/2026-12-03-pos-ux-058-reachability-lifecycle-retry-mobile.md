# POS-UX-058 | Revoke stale Kasa reachability retry after app lifecycle transitions

State: STARTED
Session date: 2026-12-03 (Europe/Istanbul)
Repo: kemallaydn/fac-pos-mobile
Branch: fix/pos-ux-058-reachability-foreground-retry-epoch
Baseline mobile main: 2db95f60b0c16c23dc8d93ef01e3fc0e9e5d7cf6
Backend main at start: b177407a34a96a1dee88294677714865698de57e
Open PRs at start: mobile 0; backend 0
Mobile main JS CI 46890331943 SUCCESS, source contracts 46890331794 SUCCESS; backend merge-main #46974415390 IN_PROGRESS at start.
Refs: LEG-139 [mobile issue #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161) (PARTIAL, keep OPEN); follows POS-UX-056 #319.
Pinned legacy: mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js. Legacy NetInfo online/offline footer is link state only; it does not provide verified backend/financial status.
Observed current code: CashierConnectivityBanner already polls anonymous HTTPS GET /api/v1/system/ping, checks in-flight generation, and rejects old origin callback after URL A->B->A. A native callback captured before background/foreground can still call the latest same-origin GET because it has no app-lifecycle epoch guard. No financial mutation, but reject stale control actions even for read-only ping.
Goal: revoke old native retry callbacks after foreground/background/inactive and preserve current manual ping, check status, origin A-B-A, app-state transitions and no-money handling. Regression tests light/dark.
Not authorized: payment/receipt/sale/stock/price/native SDK, new packages or provider calls. Real device/staging acceptance NOT RUN.
Tests NOT RUN at START. Required exact-head mobile JS/TS/ESLint/Jest + Source Contracts SUCCESS before SHA-locked squash.

## IN_PROGRESS source checkpoint
Changed: `src/features/connectivity/CashierConnectivityBanner.tsx`, `__tests__/CashierConnectivityBanner.test.tsx`, design contract and project plan/status. Foreground epoch revokes retained native handlers even for unchanged origin; disabled state checked at event time by captured handler. Automatic anonymous GET and financial default-OFF unchanged. Local Node/Jest/Android NOT RUN. Exact-head mobile CI pending.
