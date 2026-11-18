# POS-MOB-004A: Manual backend ping diagnostic

## Source contract
The only anonymous backend path currently shipped by FAC POS Backend OpenAPI v1 is `GET /api/v1/system/ping`; the response is strictly `{"status":"UP"}`. This endpoint is process liveness only. It is **not** a readiness, store/terminal authorization, payment, acquirer, offline sync or fiscal check.

## Client safety
- Settings is the sole UI surface. No automatic call on screen mount or on URL keystrokes.
- User supplies an HTTPS *origin* manually. `PosApiClient` rejects HTTP (including LAN), credentials in URL, paths, queries and fragments. Dev-only loopback bypass is NOT enabled.
- Only anonymous GET is sent, with a six-second timeout, redirects blocked, no retry and no Authorization header.
- URL and resulting state live only in React memory, not preferences, SQLite, analytics or logs.
- In-flight stale response cannot change screen state after changing address or unmounting.
- All failure states explicitly remain unknown. Even `UP` cannot enable financial or terminal actions.

## Validation
- `tests/connection-status.test.mjs` covers error classification, non-financial success wording and all states.
- `__tests__/App.test.tsx` checks the Settings ping control exists and is disabled for an empty address.
- Existing API tests still cover HTTPS validation, redirects, network failures and exact response.
- Exact-head macOS CI: source contract tests, real npm ci, TypeScript, ESLint, Jest. No physical hardware or real host was tested.

## Pending
Native device connectivity, TLS chain, login/session/role provisioning, store and terminal selection, printer/PSP SDK and sales flows remain future tasks.
