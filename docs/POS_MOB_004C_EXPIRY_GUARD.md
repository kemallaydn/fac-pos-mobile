# POS-MOB-004C: JWT expiry and safe foreground resume

**Status:** Implemented in feature branch; Mac CI and device E2E to be verified separately. Auth remains default-off in backend and force-off in production.

## Observed bug on previously merged mobile main
- `sessionHasValidScope(session)` was evaluated while rendering the home login/selection panel, and on store presses.
- Leaving the app on Settings or Operations could keep the bearer JWT and a selected merchant/store in React memory beyond `accessTokenExpiresAt`; no automatic state clearing existed.
- A slow `POST /password-login` followed by `GET /auth/context` could admit a JWT which had expired between those requests. Duplicate taps could produce concurrent login HTTP requests before React re-rendered the button disabled state.

## Solution
- `usePosSessionExpiry` lives in `PosAppShell`, not only the login panel. It observes the server-issued expiry with a bounded JS timer. Callback is scoped to the specific session object and will not delete a replacement session.
- AppState `active` event immediately rechecks the JWT, protecting the foreground return even if native background suspension delayed the JS timer. Cleans listener and timer on unmount and session replacement.
- On expired session: release in-memory `accessToken`, clear merchant/store selection, show a Turkish session-expired message, require new sign-in. Does **not** send expired bearer to logout (server already rejects expired JWT). Server session may remain until its own TTL/revocation, but the mobile never receives a refresh token.
- Immediately blank the password field on submit and reject repeated submits via synchronous ref; accept an authenticated context only while its token is still in date.
- No AsyncStorage, Keychain, refresh, sale/payment/terminal permission, background network call, or SDK addition.

## Verification
- `tests/pos-session-model.test.mjs`: exact expiry boundary, invalid expiry, bounded timer overflow.
- `__tests__/PosSessionExpiry.test.tsx`: Jest fake timers, foreground wake, obsolete timer cancellation and unmount cleanup.
- Existing `App.test.tsx` remains a logged-out smoke test.
- Full npm/TypeScript/ESLint/Jest + source contract CI on macOS ARM64 **PENDING**; physical Android test **NOT RUN**.

## Limitations and next gates
- OS timers/background delivery cannot be guaranteed. Foreground recheck is mandatory.
- Backend revocation of a still-valid JWT from another device will be enforced server-side on authenticated requests, but an already-rendered read-only merchant list may remain until local JWT expires. Future terminal/sale actions MUST always check current server authorization.
- Real staging login, tenant assignment provisioning, edge gateway brute-force protection and independent security review remain OPEN. No money-moving operations are available.
