# POS-UX-048 | Logout completion cannot write into replacement cashier UI

Refs: [POS-UX-048 #295](https://github.com/kemallaydn/fac-pos-mobile/issues/295), previous source-only login origin isolation [#294](https://github.com/kemallaydn/fac-pos-mobile/pull/294).

## Baseline and risk

On main fb154ff585e6bede826c5067078592740e838353 the logout flow correctly disposes the volatile local token and in-memory basket with `onLocalLogout()` **before** the server POST `/api/v1/auth/logout` completes. However, the old async success or failure unconditionally calls `setNotice`, potentially overwriting a replacement cashier's login or authenticated screen. One shared `signingOut` flag can also block the replacement session's sign-out while the original server request is still pending. This is a source-level concurrency hazard, not proof of an incident.

## Implemented guard (source only)

- Each logout has a unique immutable `LogoutRequest` reference, its original session, HTTPS origin, merchant/store IDs, a monotonic render scope epoch and the count of new sign-in attempts. The remote server request uses the captured original token and original origin. No third-party data is emitted or logged.
- A remote response may show its status only while mounted and either (a) the exact original scope is still rendered, preserving the existing isolated regression harness, or (b) the **one immediately following** local-logout `session=null` scope at the same origin is rendered. An origin A->B->A transition, a new cashier, even a new login attempt without any authenticated session, or unmount invalidates the old response.
- The first render of a different origin/session releases that old logout's synchronous UI gate so a new authenticated cashier can sign out without waiting for old HTTP. Each old `finally` clears the gate **only** if its own request still owns the current ref; it cannot unlock or overwrite a newer in-flight logout.
- The local token and unpriced identity basket still clear immediately. Any server revocation failure is described only when the original scope is still current; no optimistic financial success, payment/PSP authorization, terminal/device command, data persistence or automatic network retry is introduced.

## Tests and acceptance

`__tests__/PosLogoutResponseScope.test.tsx` adds seven Jest cases: light/dark old success after replacement session; light/dark failed original revoke while new session's revoke is pending, including double-tap old finally isolation; A->B->A local-logout scope; old failed revoke while a new password-login is pending; response after unmount. Existing `__tests__/Leg007SafeManualLogout.test.tsx` remains the success/failure and confirmation baseline.

PR exact current HEAD must pass JavaScript/TypeScript/ESLint/Jest and isolated HTTPS contracts, plus Source Contracts, both completed SUCCESS before squash merge. Real Android, software/hardware keyboard, scanner, TalkBack/200% font, approved staging/provider and fiscal/device acceptance **NOT RUN**. No backend, API shape, PSP, money, price/stock/tax, native vendor SDK or release changes.