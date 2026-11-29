# LEG-007 | Safe manual logout with unsaved identity basket warning

**Scope:** Source-only partial UI for [LEG-007 mobile issue #76](https://github.com/kemallaydn/fac-pos-mobile/issues/76). NOT a complete session-recovery/PSP/TMS/HOLD handoff policy. Leave issue OPEN.

## Frozen source (OBSERVED)

Pinned read-only `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js`, approx lines 247–275:
- Footer logout icon opens a native `Alert.alert` after a beep, with no/cancel and yes. Yes calls `navigation.replace('Login')`.
- That UI does **not show** an independently verified server-token revocation, unsubmitted stock/quote retention, pending PSP/TMS/fiscal payment handling, or persistent outbox/HOLD reconciliation. The old native beep/dialog implementation and legacy menu/payment code are NOT copied.
- User-intent requirement is explicit consent before discarding local work, not validation that a sale, physical terminal or payment finished.

## Existing new POS safety (VERIFIED SOURCE)

- `PosSessionPanel.signOut` immediately invokes `onLocalLogout` to discard **in-memory access token, selected store and volatile product identity basket**, then calls existing `api.logout(token)` best effort. Network or server failure is surfaced as unconfirmed remote revocation; local token is not retained.
- `PosAppShell` automatically drops session and volatile basket on actual session expiry, origin changes and explicit authorized-store switches. This forced expiry/security path must NOT require user consent to clear an expired credential.
- Local basket is barcode/stock identity + quantity only. It is **unpriced**, not a sale/quote, and does not represent paid items. Separate SQLite sale/hold recovery journals and read-only reconciliation panels must not be cleared or auto-replayed by logout UI.

## New controlled manual-only behavior

- `PosAppShell` passes `hasUnpricedBasket={basket.lines.length > 0}` to `PosSessionPanel`. Default false retains the existing direct signout for an empty identity basket.
- If manually closing a session while a local identity basket has lines, the session panel first renders an accessible **inline confirmation** (not a blocking native SDK modal), explaining only that temporary unsaved barcode identity lines will be cleared. It makes no claim about payment/transaction outcome and explicitly states that UNKNOWN/HOLD records are not erased or retried.
- Two min-56dp actions: **Çıkışı iptal et** only closes the confirmation; **Sepeti temizleyip çık** continues the original immediate local token disposal and best-effort server revoke. No barcode, customer, PAN, OTP, token or payment reference is shown.
- An outdated confirmation is dismissed when session object changes or basket is emptied. Duplicate signout presses while a server logout request is in flight are ignored. Remote logout failure **does not undo local signout** or silently imply server revocation.
- Forced session timeout, revoked user context, origin change and store switch are still immediate fail-closed local cleanup and unaffected by this manual-only warning.

## Source tests, honest acceptance

- `__tests__/Leg007SafeManualLogout.test.tsx`: empty basket direct logout, light/dark confirmation, no network or local mutation on cancel, no token in render, min 56dp buttons, confirm local-first and one remote call despite double native press, network-failure warning after local disposal, changed session/basket stale prompt discarded.
- Existing `App.test.tsx`, `PosNavigationRole.test.tsx`, `PosBasketUndoShell.test.tsx`, `usePosSessionExpiry` tests must remain green; no compiled Android binary or real remote session was exercised locally.
- Merge only with **both exact current PR HEAD** POS Mobile JavaScript baseline (TS/ESLint/Jest/HTTPS source) and Source Contracts completed SUCCESS and a mergeable PR. No old-head green tests count.
- Still **NOT RUN**: real Android TalkBack, 200% font and short-height phones/tablets; click-outside/back accessibility; offline device shutdown; authenticated staging session revoke; simultaneous historical pending HOLD/journals and logout; physical PSP/TMS/fiscal and server token revocation review. No payment feature flag was enabled. This is **P partial source only**, not full LEG-007 acceptance.
