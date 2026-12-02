# POS-UX-060 | Deterministic HTTP deadline even if transport ignores abort

State: STARTED | 2026-12-03 (Europe/Istanbul)
Repo: kemallaydn/fac-pos-mobile
Branch: fix/pos-ux-060-http-hard-deadline-no-retry
Baseline mobile main: aefdbbfe6608234a2a5cb87526c409ae686a074a
Verified prior main JavaScript CI #46976397050 SUCCESS and Source Contracts #46976397190 SUCCESS.
Backend main at start b177407a34a96a1dee88294677714865698de57e, full CI #46974415390 SUCCESS.
Mobile and backend open PRs: 0.
Related LEG-139 #161 still OPEN for network/device acceptance; this is source-only, no attempt at full parity.
Pinned legacy reference: mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js (NetInfo link indicator; no trusted payment readiness).
Current source observation: PosApiClient.request sets AbortController timeout, but awaits transport (and response.json) directly. If RN fetch/adapter ignores AbortSignal, a request may remain pending indefinitely and a Kasa reachability indicator may remain checking. No promise deadline is enforced.
Goal: guarantee caller observes TIMEOUT even when transport or response body never settle; discard any late response; preserve existing 401/403/invalid-response handling and safe non-retry/UNKNOWN behavior for all writes. No retries, no new provider endpoint, no mutation/API contract changes. Test GET ping transport hang + late success; body hang; explicit POST login/logout single attempt timeout; fresh request after timeout.
No Android hardware, real ISP, staging, PSP or device testing; keep money default OFF.
Local Node/Jest NOT RUN at start. Merge requires exact PR HEAD mobile TypeScript/ESLint/Jest plus Source Contracts SUCCESS and clean SHA-locked squash.

## IN_PROGRESS | source checkpoint

Added hard HTTP response deadline in `PosApiClient.request`, shared for transport and response.json and guaranteed TIMEOUT when transport ignores abort; no auto retries or new endpoints. Jest tests injected hanging GET, hanging JSON, single non-retried POST, late 200 ignored, subsequent explicit ping, 401/403. Updated LEG-139 design/status/plan. Local tests NOT RUN; exact PR-head CI mandatory. No real money or device evidence.
