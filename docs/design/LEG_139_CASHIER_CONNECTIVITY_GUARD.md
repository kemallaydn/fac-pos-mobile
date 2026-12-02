# LEG-139 | Kasa network-loss warning and safe read-only recheck

**Scope:** Partial source foundation for [LEG-139 issue #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161); the LEG item stays OPEN until staging E2E, physical device and cross-screen acceptance evidence exists.

## Frozen legacy characterization (OBSERVED)

Read-only `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js`:

- `componentDidMount` subscribes to `NetInfo.addEventListener(this._handleConnectivityChange)`.
- Callback assigns `state.isConnected` to local `connectionStatus`; Home footer displays online/offline using `Status`; `componentWillUnmount` unsubscribes.
- This is **transport link state**, not a verified backend, authenticated merchant/store, product inventory, payment authorization or provider outcome.
- The same legacy screen includes `ProfiloModule.TestConnection` and unrelated catalog preload; these are **not** copied. No safe idempotency/reconciliation or payment retry semantics are established by that UI.

## New source-only behavior (PROPOSED until verified by CI)

`src/features/connectivity/CashierConnectivityBanner.tsx` is mounted only while the new app is on the **Kasa** route (phone and tablet). The current RN app has no installed NetInfo dependency; this thin slice therefore reports **backend-process reachability**, not Wi-Fi or mobile-radio connectivity.

- With no configured HTTPS base URL, it explains that access is unverified and does not send requests.
- With a configured URL, only the existing strict `createPosApiClient({baseUrl, timeoutMs: 6000}).ping()` anonymous `GET /api/v1/system/ping` is sent on Kasa entry, at most once per **30 seconds** while Kasa is visible/foreground, and on a deliberate retry tap.
- `AppState` background/inactive suspends probes and invalidates pending responses; foreground causes one GET recheck. Kasa exit and URL changes remove observer/timer and invalidate stale responses. No native NetInfo, new package, persisted hostname, logged token, bearer, merchant/store/terminal or PSP call.
- Statuses include unconfigured, checking, reachable-process-only, HTTPS invalid, timeout, unreachable, unexpected and paused. No failure is interpreted as a declined payment and no success as payment-ready.
- The status uses shared `PosNotice`, light/dark semantic colors, accessible polite announcements and a minimum 56dp button. The only action retries a **read-only ping**, not a payment, sale, refund or durable outbox mutation.
- Existing `ConnectivityPanel` in Settings remains a separate **manual-only** check. Basket reducer, active scope, recovery indicator, product identity and disabled amount/checkout stay unchanged.
- A failed ping may appear **up to 30 seconds plus 6 seconds timeout** after a real link outage; this is not an immediate NetInfo offline event. Network returns are not terminal/provider readiness. Avoid claiming full LEG-139 parity based on this slice.

## Code and test evidence

| Verification | Source assertion |
| --- | --- |
| No base URL => caution, no HTTP, retry disabled | `CashierConnectivityBanner.test.tsx` |
| On Kasa entry, manual retry, interval => anonymous HTTPS ping only | `CashierConnectivityBanner.test.tsx` |
| Network failure => caution, safe read-only retry, no financial state | `CashierConnectivityBanner.test.tsx` |
| Background stops GET, discards late success; foreground rechecks | `CashierConnectivityBanner.test.tsx` |
| URL change cannot admit previous host result; unmount clears timers | `CashierConnectivityBanner.test.tsx` |
| Light/dark and failure state messaging; no paid/success claim | `CashierConnectivityBanner.test.tsx` |
| Kasa-only app routing, old checkout disabled, settings ping unchanged | `App.test.tsx` and existing suites |

**CI gate:** both required mobile **exact PR HEAD** JavaScript/TypeScript/Jest/ESLint and source-contract workflows must complete SUCCESS and the PR must be mergeable before a squash. Local Node, Android emulator, APK and production/staging connectivity are **NOT RUN** from GitHub source API.

**Real acceptance still OPEN:** Android 360/480/768/1100/1280dp, 200% font and TalkBack, app background/return, Wi-Fi unplug and captive portal, TLS failure vs actual link failure, 30-second probe load, terminal hardware and staging backend, account/store changes, production security review. No real money movement or pending UNKNOWN/HOLD outbox replay is enabled. LEG-139 remains `P` source-only, never `done`.

## POS-UX-058 | AppState epoch protection for retained native retry handlers

After a Kasa ping completes, a native press callback created in the previous **foreground epoch** must not send even an anonymous GET if the app has entered background/inactive and resumed with the same HTTPS URL. `CashierConnectivityBanner` now advances a separate manual-retry epoch on both suspend and resume. A handler captures its render epoch, confirms the origin object and current foreground state, and refuses to run when disabled. Existing request generation, scoped origin A->B->A fences, 30s poll and GET-only ping remain intact.

Light/dark Jest tests prove pre-suspend and paused callbacks are revoked, current handlers can still send a single read-only ping, and a native handler captured while the button was disabled during a pending GET cannot fire after completion. This is local source reliability only, not NetInfo/device/link status, trusted session, PSP outcome or backend readiness. Real Android, app life-cycle and staging tests remain NOT RUN. LEG-139 #161 stays OPEN.

## POS-UX-059 | Origin-owned visible reachability state

Prior code fenced stale async pings and old native retry callbacks correctly, but kept the *displayed* status as an unscoped React state. Before the next effect begins, a new configured URL could briefly show the previous host's `process-reachable` status. Repeating an origin string (A -> B -> A) is not the same origin epoch.

The new `CashierReachabilityObservation` stores both status and its unique `origin` object, and `displayedCashierReachabilityStage` derives a fail-closed render-time state: previous-host or previous-epoch status is replaced immediately by `checking`, `unconfigured`, or `paused`, never by an old UP. Result and failure observers write only to their captured origin. In-flight, native event and AppState guards, anonymous HTTPS GET, interval and manual retry behavior are unchanged. Light/dark Jest and pure render selector A -> B -> A tests cover the boundary. Not an authenticated device/network/payment certification; LEG-139 #161 stays OPEN for hardware/staging.

## POS-UX-060 | Hard HTTP response deadline when native transports ignore abort

The shared `PosApiClient.request` previously used an AbortController timer only. An injected RN/network transport that never rejects on signal abort, or a response that never resolves `json()`, could leave Kasa GET ping (and a UI read) pending forever despite configured `timeoutMs`. The client now shares one explicit deadline promise across transport and response-body phases. On expiry it aborts best-effort and **rejects as TIMEOUT** even if the transport ignores abort. A delayed transport result cannot later turn that timed-out request into success.

The same fail-closed deadline applies to *already existing* authorized read/writes without creating any new endpoint or retry. Crucially a timed-out POST/PATCH/PUT/DELETE is an **unknown remote outcome**, not proof of failure or permission to send another; this change does not retry or mutate app financial state. Jest regressions use injected never-settling transport and JSON, late HTTP 200, explicit logout POST one attempt, second *manually initiated* ping, and unchanged 401/403 handling. This is source-only and not a real device/network, payment or provider acceptance. LEG-139 #161 stays OPEN.

## POS-UX-062 | Server-generated diagnostic support ID (2026-12-03)

Backend [#220](https://github.com/kemallaydn/fac-pos-backend/pull/220) supplies an opaque server-owned UUIDv4 `X-Request-Id` per HTTP request. The RN `PosApiClient` now reads **only** this optional response header from the configured backend and validates strict UUIDv4 format before associating `diagnosticRequestId` with 401/403/HTTP_ERROR, parsed-body failures and known body timeout failures. Invalid/hostile/missing/unreadable headers are dropped. A local configuration or network error without response headers never invents a code. The code is not a receipt, financial request ID, provider reference, authentication token or payment idempotency value.

The Kasa reachability banner displays only the safely decoded `Destek istek kodu` attached to the current failed *anonymous GET ping*. It never displays arbitrary response body, URL, request headers, session, actor, merchant or terminal data. The code is revoked on retry, success, background and URL origin A->B->A, including old async completions, using the existing source-bound observation. GET cadence and no-money-on-UNKNOWN behavior are unchanged. If the configured server does not expose this response header, the UI works normally without a code. React Native fetch is primary; a web CORS deployment may require explicit expose-header policy, not assumed here.

Jest tests cover 401/403/503, malformed/hostile header, inaccessible native header, JSON throw, body timeout and no ID on transport failure; light/dark current error, success clearing and A->B->A. Source-only, real Android/network/TalkBack/support logs retention and signed external provider correlation NOT RUN. LEG-139 mobile #161 and LEG-143 backend #146 remain OPEN.
