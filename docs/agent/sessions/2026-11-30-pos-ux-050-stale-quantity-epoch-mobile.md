# POS-UX-050 | Guard stale basket quantity events across A-B-A

## STARTED (2026-11-30)
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/300; shared origin epoch groundwork #299, broader #177 remains OPEN.
- Verified mobile main before START: `23c29bc970f9d661160d27aba31bdae5a2d5a4d2`, 0 open PRs, main JS run #46438550759 SUCCESS and Source Contracts #46438550897 SUCCESS.
- Verified backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`, 0 open backend PRs, verify run #46271050548 SUCCESS.
- Branch: `fix/pos-ux-050-stale-quantity-epoch` from exact mobile main above.
- Code-path risk (not field incident): retained quantity callback checks row reference and same-value session/URL/store but does not check unique origin epoch. A->B->A can revive old onPress when the same line instance is still presented.
- Scope: current-epoch condition on `CatalogPanel` basket quantity onQuantity; Jest light/dark A-B-A regression with same line reference and current callback success. Update PROJECT_STATUS. No API/backend, real-price, tax, stock, payment/PSP, native SDK, or release changes.
- TypeScript/ESLint/Jest locally NOT RUN. Before merge require exact-current PR-head JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts SUCCESS, clean PR and expected SHA squash. Real Android/scanner/TalkBack/200% font/staging/device/provider NOT RUN.

## NEXT
1. Implement guard and regression, record source changes.
2. Open PR, inspect exact-head both required CI outcomes, squash only if PASS.
3. Preserve broad #177 and hardware/provider acceptance as OPEN.

## IN_PROGRESS checkpoint
- Code guard `src/features/catalog/CatalogPanel.tsx` commit `1aafb9f90b650d193293436c0c4267234faa03f1`.
- Light/dark A-B-A regression `__tests__/CatalogStaleQuantityCallbacks.test.tsx` commit `2c5ce5221b4a524916a3ed0f1cff9fab3a239c1b`.
- PROJECT_STATUS notes commit `ae51f85a97b4634e439df4aa11cd1d1cb19e24b3`.
- Local test NOT RUN; branch CI to be triggered by PR. No backend/device/payment change.
