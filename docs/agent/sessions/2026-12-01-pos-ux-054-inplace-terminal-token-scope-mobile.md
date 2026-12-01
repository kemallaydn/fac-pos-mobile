# POS-UX-054 | In-place token rotation revokes shared terminal scope

## STARTED — 2026-12-01 GitHub-connected assistant
- [Issue #314](https://github.com/kemallaydn/fac-pos-mobile/issues/314), partial [parent #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177). Parent OPEN for physical acceptance.
- Verified mobile main exact `ae275474bc22b14a63204529ca94e08355aec2b8`; post-merge JS #46635854760 SUCCESS (585/585 Jest, 68 suites) and Source Contracts #46635854762 SUCCESS. Zero open mobile PRs.
- Backend main exact `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; zero open backend PRs. Backend not changed in this session.
- Branch `fix/pos-ux-054-inplace-session-token-epoch` from exact mobile main; GitHub-only source edits, no checked-out local workspace or uncommitted work inspected.
- Code evidence: `useTerminalScopeIdentity` checks `session` ref and baseUrl/merchant/store but not `accessToken` contents. The shared `createEligibleTerminalLoader` already compares captured token values after async. When a session object is reused and its token mutates in place, a delayed Catalog/PriceLookup read-only GET may otherwise pass current scope checks before the next React render.
- Bounded goal: capture bearer string only privately for a bound scope identity; synchronous `isCurrent` fails closed on in-place token mismatch. On render with changed token, replace scope identity so the candidates, selection and previous handlers revoke. Preserve identical-session non-auth label rerenders, scanner Enter and first blank-terminal same-batch barcode.
- Tests: light/dark React Test Renderer for BOTH Catalog and PriceLookup using deferred FOUND read and in-place rotated token **without rerender**, assert no product/quick-scan add, no stale handler GET, then rerender to revoke list. No production bearer/token logging.
- Do not touch backend, payments/PSP, prices/stock/VAT, fiscal, native SDK, authorized staging, real Android/physical scanner, TalkBack/200% font. These are NOT RUN/disabled.
- Local TypeScript/ESLint/Jest NOT RUN. Required before squash: exact current PR HEAD JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts completed SUCCESS, clean mergeability and expected SHA.

## NEXT
1. Add shared runtime token-at-bind guard and two screen regressions.
2. Update docs and checkpoint; open PR.
3. Check both exact-head workflows, repair failures, SHA-locked squash only when fully green; keep #177 OPEN.

## IN_PROGRESS checkpoint 2026-12-01
- `src/features/terminal/useTerminalScopeIdentity.ts` binds private token value and invalidates stale scope without rerender, commit `cea9914f9df7cc32deea9c0248990f40657e1034`.
- `__tests__/CatalogTerminalPicker.test.tsx` light/dark deferred quick-scan FOUND with in-place bearer change and old native event rejection, commit `387437268d05e2abcac41786683bd0bf74257277`.
- `__tests__/PriceLookupPanel.test.tsx` light/dark deferred FOUND with in-place bearer change and on next rerender candidate list reset, commit `1d866b6a6da7d322bb33b4d9d8ed1dab7f8e70fa`.
- Updated `PROJECT_STATUS.md` commit `09497e22166d1efd8667bc79b629e6742f504680` and terminal architecture note `8c1d724f62459a4244153441b94b3b197d8ebc1d`.
- Source-only, no backend/provider/payment/device SDK, no new HTTP route, no credentials persisted. Local TS/ESLint/Jest NOT RUN.
- NEXT: open PR and verify exact current head both CI workflows. Fix failing tests without bypassing safety; squash only when full CI SUCCESS and clean.
