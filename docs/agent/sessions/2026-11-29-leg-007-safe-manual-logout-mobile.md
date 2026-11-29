# LEG-007 | Optional manual logout confirmation for unsaved local identity basket | START

| Field | Verified |
| --- | --- |
| Agent / tool | ChatGPT GitHub connector |
| State | STARTED |
| UTC | 2026-11-29T13:41:50.594Z |
| Repo/branch | kemallaydn/fac-pos-mobile / feat/leg-007-local-basket-logout-warning |
| Mobile main at start | 64b377f2db2385f1a6bb0fe2703ffec8423eb510 |
| Backend main at start | 2fdae10f77fd6eab67859255a729ce3dda98cdb6 |
| Open PRs | Mobile 0; backend #172 golden fixture tests, exact HEAD 570950cfa221f9e174ca3b0afdbe78d661bfda96 |
| Backend CI | Backend #172 Verify #46268472420 QUEUED, not green; unrelated to this mobile feature |
| Legacy issue | https://github.com/kemallaydn/fac-pos-mobile/issues/76 (LEG-007, remains OPEN) |
| Read-only frozen source | mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js |
| Procedure | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> live GitHub state |

## Observed old and current behavior

- The legacy Home/Small footer sign-out icon runs beep then a localized `Alert.alert` with cancel / yes. The yes handler only `navigation.replace('Login')`. That source does NOT demonstrate server token revocation, durable pending-payment/HOLD review, or state-preserving logout.
- New `PosSessionPanel` does **immediate volatile local logout** by `onLocalLogout()`, dropping authenticated session, selected store and volatile product identity basket, then sends read-only-authentication `logout(session.accessToken)` best effort; failure reports revocation unconfirmed. `PosAppShell` timeout/logout/scope change reset local identity basket; SQLite/HOLD recovery services are separate and must not be deleted by logout UI.
- Narrow actual UX gap: when the operator's unpriced local barcode-identity basket has lines, a deliberate manual logout currently clears those lines with no confirmation. Do not infer there is a real paid sale or automatically retry provider charges.

## Proposed source-only change

1. Pass optional `hasUnpricedBasket={basket.lines.length > 0}` from `PosAppShell` to `PosSessionPanel`. Default false preserves all existing signed-out and empty-basket behavior.
2. For manual sign-out with nonempty volatile identity basket, render an accessible inline confirmation with two >=56dp actions: `Çıkışı iptal et` (no network, no basket mutation) and `Sepeti temizleyip çık` (existing immediate local token disposal + best-effort server revoke). Do not show barcode, customer, token, price, financial ID or provider ref.
3. Cancel prompt if session identity changes or basket becomes empty. Guard duplicate sign-out while request is in flight. **Session expiry/forced scope invalidation must still clear immediately with no user confirmation**.
4. Jest component tests for no-basket direct logout, basket warning cancel, confirm exactly once, server logout failure after local discard, session expiration behavior unchanged. No payment/native/Android/PSP/TMS/fiscal operations.
5. Update Mobile LEG-007 matrix N->P **partial UX source**, PROJECT_STATUS, IMPLEMENTATION_PLAN and design note; issue #76 stays OPEN for durable UNKNOWN/HOLD inventory and physical device/staging/security acceptance.

## Verification

Local TypeScript/Jest/Android tests NOT RUN through source-only connector. Before squash: exact **current Mobile PR HEAD** `POS Mobile JavaScript baseline verification` (TypeScript/ESLint/Jest/source) AND `POS Mobile source contracts` completed SUCCESS, plus mergeable. Backend #172's CI must never be borrowed.
