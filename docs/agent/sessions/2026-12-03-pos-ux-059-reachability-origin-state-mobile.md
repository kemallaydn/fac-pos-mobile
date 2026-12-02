# POS-UX-059 | Scope Kasa reachability display state to the exact origin epoch

State: STARTED | 2026-12-02T21:33:52.119Z
Agent: GitHub connected source editor
Repo: kemallaydn/fac-pos-mobile
Branch: fix/pos-ux-059-reachability-origin-state-fence
Observed mobile main at START: 0e989cbcd124e2dea1fd054cc0b0a4b86972e313
Observed backend main: b177407a34a96a1dee88294677714865698de57e
Open PRs mobile 0, backend 0. Backend main #46974415390 SUCCESS.
Mobile #336 exact HEAD tests JS #46974938689 SUCCESS and Source #46974938684 SUCCESS; post-merge mobile main Source #46975334722 SUCCESS and JS #46975334736 IN_PROGRESS at START.
Linked parent: LEG-139 mobile #161 (keep OPEN); follows #336 POS-UX-058.
Frozen legacy evidence: mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js: NetInfo link status only; does not prove backend/process/payment readiness.
Observed current issue: `CashierConnectivityBanner` guards async completions and retained retry on origin object identity but stores last `stage` without associating it with the originating URL epoch. During a host switch, the prior `process-reachable` status can appear before useEffect starts a new GET, misleadingly attributing success to a different origin; A->B->A can revive same-URL previous result if compared by text.
Scoped goal: store `{origin,stage}` together; render a neutral/pending or unconfigured status immediately for any new origin, while preserving old/current GET-only ping, in-flight protections, background/resume and manual retry callback fences.
Out of scope: financial commands, product prices, payment provider, real NetInfo/hardware, new dependencies, backend and API contract.
Device Android/TalkBack/200%/Wi-Fi outage and PSP/staging tests: NOT RUN.
Source/local tests: NOT RUN at start. Merge gate: same exact HEAD mobile JavaScript/TS/ESLint/Jest + Source Contracts CI SUCCESS; no conflict; expected SHA squash.
NEXT: implement and add pure A->B->A scope + React regressions, open PR, inspect exact HEAD CI then merge only on green.

## IN_PROGRESS | source checkpoint

Changed `CashierConnectivityBanner.tsx`, `cashierReachabilityModel.ts`, `__tests__/CashierConnectivityBanner.test.tsx`, `docs/design/LEG_139_CASHIER_CONNECTIVITY_GUARD.md`, status and plan. Added origin-owned displayed reachability observation with render-time stale success suppression and pure A->B->A / component pending GET regressions. Existing disabled money flags, HTTP and React AppState guards unchanged. Local tests NOT RUN; exact-head CI needed.

## IN_PROGRESS | exact-head CI repair

First PR head `b8971302b04b0031a22dbff83af9363b42f558bc`: Source Contracts run #46975822189 SUCCESS; JS run #46975822372 FAILURE at ESLint `react-hooks/exhaustive-deps` missing `origin` in the existing AppState effect because it now writes origin-bound status. TypeScript stage passed; Jest did not run on this failed head. Repaired effect dependencies `[baseUrl, check, origin]` without changing runtime flow. New current HEAD CI must be rerun; do NOT merge based on old runs.
