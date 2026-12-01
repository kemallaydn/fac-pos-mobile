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

## IN_PROGRESS (2026-12-01)
- Implementation: `src/features/catalog/CatalogPanel.tsx` resets `barcode` in `chooseTerminal`, commit `6bf91b52a733ba0d647279c06b40e14b06cd0570`.
- Light/dark renderer regressions: `__tests__/CatalogTerminalPicker.test.tsx`, commit `b5d22d8a891fe1520ef550505392e2c9ed50a6ce`. They check first same-batch legitimate barcode, T1->T2 clearing, old Enter/search/edit inert, a fresh T2 identity-only GET and T2->T1 clearing.
- Documentation: `PROJECT_STATUS.md` commit `795908caa9886260f5539c9f43fca48c7f0cde55`; `docs/architecture/POS_REF_001_SHARED_TERMINAL_CHOICES.md` commit `942cc1a711e400d5139a0f20dce60b336de09bac`.
- LOCAL CHECKS NOT RUN. No changes to backend/SDK/payment/provider/price/stock/VAT/fiscal. Real Android scanner, TalkBack, approved staging NOT RUN.
- NEXT: Open PR, inspect exact PR HEAD CI and fix failures; SHA-locked squash only with two completed SUCCESS; #177 remains OPEN.
