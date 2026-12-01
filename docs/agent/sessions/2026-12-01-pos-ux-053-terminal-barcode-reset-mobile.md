# POS-UX-053 | Kasa barcode reset on eligible-terminal switch

## STARTED (2026-12-01, GitHub connector)
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/312; parent https://github.com/kemallaydn/fac-pos-mobile/issues/177 stays OPEN.
- Mobile main: `a06d2842f5c72fc1045171eeaabcd166d7f20193`, exact-main JS [#46633846220](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46633846220) SUCCESS (583/583 Jest, 68 suites), Source Contracts [#46633846176](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46633846176) SUCCESS. No open mobile PRs.
- Backend main: `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`, CI SUCCESS on previous verified run; no open backend PRs.
- Created `fix/pos-ux-053-clear-barcode-on-terminal-switch` from exact mobile main. GitHub contents edits only; no local checkout/uncommitted files inspected.
- Observed source divergence: `CatalogPanel.chooseTerminal` invalidates requests and selection but retains `barcode`. `PriceLookupPanel.chooseTerminal` resets it. Permitted T1 -> T2 (basket empty) may retain T1 text and present an active T2 GET without a new scan. This is a source code risk, not a reported incident.
- Bounded goal: clear Kasa barcode on every valid eligible terminal choice, preserve first blank->terminal same-batch scanner text, reject old T1 callbacks, allow only fresh T2 scanned/manual input. Light/dark React regression; no financial privileges.
- Do not change backend, provider, PSP/payment, price/stock/VAT, fiscal, hardware terminal SDK, release gates, or legacy source. Real Android, physical scanner, TalkBack/200% fonts, authorized provider/staging NOT RUN.
- Local TypeScript/ESLint/Jest NOT RUN. Merge gate: exact current PR HEAD JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts both completed SUCCESS, conflict-free expected-SHA squash.

## NEXT
1. Implement targeted barcode reset and light/dark regression, document behavior.
2. Open PR, inspect new HEAD CI, fix failures without weakening safety.
3. Merge only green; leave broader #177 OPEN for hardware/device/provider acceptance.
