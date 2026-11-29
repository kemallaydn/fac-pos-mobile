# LEG-139 | Cashier backend reachability banner | START

| Field | Verified value |
| --- | --- |
| Agent | ChatGPT connected GitHub source API |
| State | STARTED |
| Started UTC | 2026-11-29T12:42:14Z |
| Repo / branch | kemallaydn/fac-pos-mobile / feat/leg-139-cashier-connection-guard |
| Mobile main at START | 17ea3e675ca54869fe1e61a706d0038357b31631 |
| Backend main at START | bd32444b4d0d7fa699ac8655b135a68cc734156d |
| Open PRs at START | 0 mobile; backend status NOT RECHECKED since last #169 merge |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/161 (LEG-139; remains OPEN for staging/device acceptance) |
| Legacy source | read-only kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js |
| Handoff route | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> current GitHub state |

## Observed frozen legacy behavior

Legacy Home/Small subscribes to `NetInfo.addEventListener`, stores `state.isConnected` as a boolean and renders online/offline `Status` in its footer. It unsubscribes on unmount; it does not demonstrate backend reachability, sale status reconciliation or safe retry policy in that screen. Do not copy its vendor `ProfiloModule.TestConnection` call.

## Narrow source-only objective / guardrails

- Render Kasa-only, accessible light/dark backend reachability warning with unknown/unconfigured, checking, ping-reachable and failure states.
- Use **only** the already-shipped strict anonymous HTTPS `GET /api/v1/system/ping` client. No token, merchant, store, terminal, raw endpoint or payload displayed/persisted.
- Only a bounded read-only check while the Kasa screen is active; pause checks while the native app is backgrounded, invalidate stale in-flight completion on scope/unmount, and allow explicit manual retry of this GET only. Keep current basket/session, payment-disabled and UNKNOWN/HOLD boundaries.
- No new NetInfo or native SDK dependency, no backend/payment/refund/reconciliation POST, no automatic re-dispatch of transactions, no physical network connection assertion. `UP` means backend process reachable **only**.
- Existing Settings manual ping unchanged; no real device or staging evidence inferred.

## START baseline / plan

- Repo current mobile main and 0 open mobile PRs verified through GitHub connector; branch created at exact mobile main, backend main verified via commit lookup.
- Source: `src/app/PosAppShell.tsx` Kasa route, `ConnectivityPanel` manual ping (separate), `connectionStatus.ts`, shared `PosNotice`, `PosApiClient` strict HTTPS ping, `__tests__/App.test.tsx`.
- NEXT 1) Add small Kasa-specific status model/component and tests, route wiring with no financial changes.
- NEXT 2) Update matrix LEG-139 N->P, design note, PROJECT_STATUS and IMPLEMENTATION_PLAN with source-only evidence.
- NEXT 3) Open `Refs #161` PR, verify both exact-HEAD JavaScript/Jest/TypeScript/ESLint and source contract workflows, squash only if completed SUCCESS and mergeable. Keep issue #161 open for staged real connectivity/UX and device evidence.

## CHECKPOINT

No code tests or Android hardware/staging testing run at START from connected source API.

### 2026-11-29T12:44:17.437Z | IN_PROGRESS (source code and docs committed, PR not yet opened)

- New `src/features/connectivity/cashierReachabilityModel.ts` and `CashierConnectivityBanner.tsx`. Bounded 30s automatic and explicit GET-only ping while Kasa foreground; no polling with empty origin, stale completion invalidated on background/unmount/baseUrl change, existing strict HTTPS client and PosNotice reused.
- `src/app/PosAppShell.tsx` only Kasa route wired; Settings manual ping, price lookup, baseUrl lock, basket, scope, terminal eligibility, recovery and disabled payment unchanged.
- New `__tests__/CashierConnectivityBanner.test.tsx` and updated `__tests__/App.test.tsx` for no URL, online/offline, retry, interval, host change, background, theme and route boundaries.
- [Source and QA note](../../design/LEG_139_CASHIER_CONNECTIVITY_GUARD.md); append-only PROJECT_STATUS / IMPLEMENTATION_PLAN; matrix LEG-139 N->P source only.
- Latest pre-PR commit `882557e1b843da853b10c9d4a2ba4b911e14d554`.
- Tests: local Node/TypeScript/Jest/ESLint/Android NOT RUN via connected GitHub source API. CI exact PR-head JavaScript and source contracts to be inspected after opening PR.
- Physical Android, real link outage/30s delay, captive portal/TLS, TalkBack/200% text, staging/provider/PSP/TMS/fiscal NOT RUN. Issue #161 OPEN.
- NEXT: open PR refs #161; verify exact current head workflows and diff; fix any failures, squash only both SUCCESS and mergeable.