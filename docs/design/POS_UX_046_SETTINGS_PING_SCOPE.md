# POS-UX-046 | Ayarlar ping istegini guncel URL ve kilit durumuna bagla

Issue: [POS-UX-046 #291](https://github.com/kemallaydn/fac-pos-mobile/issues/291). Related: existing Kasa reachability [LEG-139 #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161), Settings text field #189 and Kasa stale-ping URL fix #255.

## Observed defect on main 45981461

`ConnectivityPanel.tsx` kept only a mutable generation count updated on *local input edit* and unmount. External `baseUrl` or `locked` prop changes did not invalidate a pending anonymous ping or old retained native `onPress` and `onChangeText` callbacks. Old success/error could paint a newer Settings view; the old edit callback could ask the parent to replace a URL while a session had since locked it. Multiple rapid taps could launch overlapping ping GETs. These are UI/isolation defects, not evidence of payment or transaction failures.

## Scope-bounded source fix

- A render scope is a **unique object** for the exact `baseUrl` and `locked` state. A->B->A is a new scope even with identical URL text. Rendered result is associated with its scope; a mismatch displays `idle` *before* effect cleanup.
- On a scope switch React invalidates the generation/in-flight fence and resets the status to `idle`. Old native onPress/input closures check scope identity and component mount status synchronously before any HTTP or input mutation. In-flight completion validates both generation and scope and cannot replace the latest status or unlock a new pending request.
- A synchronous single-flight guard prevents a retained double-tap from sending two GET pings. Valid manual ping while the session is locked remains available as an **anonymous read-only** diagnostic; editing the HTTPS origin is blocked while locked. Local edit invalidates the older pending response.
- Only the existing `createPosApiClient({baseUrl, timeoutMs: 6000}).ping()` is used. No new network endpoint, token, cash total, payment/refund, price/stock/tax, backend, SDK, Android native or release flag changes. `ping UP` still means only process reachability, not terminal or financial readiness.

## Tests and acceptance boundaries

`__tests__/ConnectivityStalePingCallbacks.test.tsx` uses light/dark React Test Renderer and mocked `createPosApiClient` for A->B->A stale retry, older pending success over newer origin failure, stale input after session lock, retained double-tap, unmount, URL editing during pending ping. Existing `__tests__/ConnectivityNotice.test.tsx` and full App routing tests stay intact.

Gate: exact-head JavaScript TypeScript/ESLint/Jest/HTTPS and Source Contracts workflows must both **completed SUCCESS** before squash merge. Real Android foreground/background, physical scanner, hardware keyboard, 200% font, TalkBack, staging and provider security acceptance **NOT RUN**; LEG-139 and device acceptance issues remain open. No real payment action is exercised or authorized.

## POS-UX-063 | Settings manual GET diagnostic support code

Backend #220 and mobile #340 provide a strictly validated server UUIDv4 `X-Request-Id` via `PosApiFailure.diagnosticRequestId` on server HTTP failures. The Settings `ConnectivityPanel` now associates that **optional** ID with its existing unique PingScope (baseUrl+locked object), and displays a safe `Destek istek kodu` only on that scope's failed anonymous GET ping. Pending/idle/success and A->B->A URL or locked transitions never show an older result; old in-flight HTTP failures cannot overwrite a new scope. Native onPress handlers captured while disabled cannot trigger a delayed ping after the button is enabled again.

Light/dark React Jest regressions cover HTTP failure code, cleared success, disabled native handler, stale async failure from A, B with distinct code, new A no code and locked scope reset. No new endpoint, credentials, request body, barcode, provider/financial reference, retention assertion or network mutation. Support ID is *diagnostic*, not trusted payment/receipt identity. Real Android/native fetch, ISP/TLS outage, TalkBack and staging support lookup NOT RUN; broader LEG-139 #161 / LEG-143 backend #146 remain OPEN.
