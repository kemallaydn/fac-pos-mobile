# POS-UX-021 | Confirm destructive store changes and keep same-store draft

State: STARTED (2026-11-30). Agent: ChatGPT GitHub connector. Repo: kemallaydn/fac-pos-mobile. Branch: fix/pos-ux-021-guard-store-selection-draft. Verified mobile main: a774deae13c03a111789972bd8c034cc674e6d6e (JS run #46283913556 SUCCESS; source contracts #46283913557 SUCCESS), backend main: 952ca9c99d7b0dae546d489c5cece2ad83a05ad5 (unchanged). Open PRs 0/0 in both repos at START.

Refs #164 modern Kasa UX and #90 LEG-026 local basket safe clear. Full device/staging/payments acceptance remains OPEN.

## Source-verified defect

PosSessionPanel currently invokes `onSelect(choice)` for a checked radio store without an idempotency check. PosAppShell `onSelect` always `dispatchBasket({type: 'reset'})` and returns route to home. With an unpriced, in-memory identity basket the current selected store button therefore silently discards that basket. Choosing a *different* authorized store also resets the basket without an explicit local confirmation, unlike manual logout which has one. AppShell intentionally clears the basket on real scope changes, and must continue to do so.

## Target

At the PosSessionPanel UX boundary, a same merchant/store ID radio press does nothing, regardless of a re-created selection object. For different authorized store selection with nonempty identity-only basket, provide a two-step accessible warning (cancel or explicit destructive confirmation); revalidate selected session, origin merchant/store IDs, target server-authorized merchant/store and still-present basket before confirming. Old delayed/duplicate confirmation must be ignored; no tokens/UI leaks. Preserve logout, session expiry, use-case scopes and automatic forced reset. In PosAppShell independently avoid reset on redundant store-selection callback, but keep reset on changed IDs. Test with light/dark React TestRenderer and actual shell basket regression.

## Gates

No backend, PSP/fiscal, price/stock/VAT, payment/HOLD retry, native SDK or physical device changes. Both exact current-head CI JS baseline and source-contract workflows must complete SUCCESS and PR mergeable for squash. Android handheld/tablet, scanner, TalkBack, 200% font, real cash drawer/provider/staging NOT RUN. Keep #164/#90 full acceptance open.

## DURING: committed implementation and test evidence
- PosSessionPanel idempotent selection, destructive alternate store confirmation and immediate pending-intent ref guard implemented. Source server-authorized merchant/store names are used for current selection display and target warning; caller-provided labels never prove authority. PosAppShell independently avoids same-ID basket/undo reset; reset on different IDs unchanged. New direct panel light/dark Jest for selected radio, warning/cancel/confirm, stale/double press and session/basket invalidation; shell test verifies the existing identity basket and undo survived a repeated same-store callback. Status and plan appended; source-only design note included. No direct local test runner, exact-head GitHub CI required. Real Android, scanner, TalkBack and provider staging NOT RUN.


## CI FAILED on first HEAD, test-only repair
- Initial PR head `e80b9da6da1ce13216a060ddde11232aa6cf93fd`: JavaScript baseline run `46393755697` FAILED in one new Jest test; **434 PASS / 1 FAIL**, TypeScript and ESLint PASS. Failure was `Unable to find node on an unmounted component` when the test accessed `.props.onPress` on an already-unmounted ReactTestRenderer node after a session/basket rerender. The application source was not implicated.
- Fixed test to capture the old onPress callback **before** rerender and invoke the saved function afterward, ensuring the stale native callback check remains meaningful. No application behavior change. Previous CI results are stale on the new commit; BOTH new exact-head JS and source contracts need completed SUCCESS before merge.
