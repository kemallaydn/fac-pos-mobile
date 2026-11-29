# POS-UX-014 | Kasa quantity validation TalkBack context
State: STARTED 2026-11-29 UTC
Mobile main 3dbca2478bbedbcdb78125f029860fbe4f4bd260; backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5
Branch fix/pos-ux-014-quantity-warning-a11y; open PRs mobile/backend 0/0
Refs mobile #160 accessibility, #201 quantity-control architecture, #164 market Kasa. Keep issues open.

Source observation: QuantityEditor shows a generic validation warning for out-of-range or empty quantity. Although a live region is set, that warning has no item identity for TalkBack; users with multiple basket rows cannot identify its source. Existing numeric range 1..999 and callbacks are correct.

Change only warning's native Text accessibilityLabel to include product description and original message. Preserve warning visible text, IDs, input behavior and financial guards. Jest light/dark product-specific invalid quantity and warning-clearing coverage.

Required: exact-head POS Mobile JS baseline + source contracts SUCCESS before merge; real Android TalkBack and 200% font NOT RUN. No payment, pricing, tax, provider, scanner or backend changes.

## DURING / CI pending

- Added native Text `accessibilityLabel` carrying item description and existing warning, `accessibilityRole=alert`, retains `accessibilityLiveRegion=polite` and visible warning/testID. Added light/dark Jest for invalid zero, matching full product name, clearing on correction and apply callback. No source finance/terminal/backend change. Local Node, device TalkBack NOT RUN; exact-head two CI checks required.


## FAILURE and repair (2026-11-29)
- Initial PR HEAD 51150e15a3bc951c885ce586aa0614e55ee3192c: Source Contracts SUCCESS (run 46279084127). JS baseline run 46279084147 FAILED on 2 light/dark `QuantityEditor.test.tsx` tests; all other 402 Jest tests passed, TypeScript/ESLint passed. Job logs show missing warning from batched `onChangeText('0')` and `onPress()` in the SAME `act`: stale React draft state was applied. Product code was not the cause.
- Test-only repair commit 59a2d537f70ea6fd0abd2ca4bd0feee839df3eb4 flushes controlled input render in one `act`, then clicks in a separate `act`. Old CI is STALE for merge; only two new exact-head workflows completed SUCCESS permit squash merge. Real device untouched.
