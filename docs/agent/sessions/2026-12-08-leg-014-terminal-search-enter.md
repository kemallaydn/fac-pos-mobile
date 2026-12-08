# FAC POS session | LEG-014 terminal search Enter

State: IN_PROGRESS
Date: 2026-12-08 UTC
Tool: GitHub connected editor
Repo: kemallaydn/fac-pos-mobile
Branch: feat/leg-014-terminal-search-enter-20261208
Starting main: 12d16922b406ca4112c7f2d364829a1dd9530d70
Companion backend main: a25bee424df0d04a8c6a08d2825423d2851e0de5
Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/80
Related: https://github.com/kemallaydn/fac-pos-mobile/issues/79 and backend https://github.com/kemallaydn/fac-pos-backend/issues/178

## Scope
Enable an explicit Enter/keyboard-submit gesture on the existing terminal-authorized INTERNAL identity-only search TextInput. Reuse the exact existing manual lookup and stale session/query/terminal/idempotency guards. Add regression tests for valid Enter, invalid/stale Enter, double Enter while pending, and no financial side effects.

## Exclusions
No new API, native SDK, search autocomplete, approved taxonomy, money, inventory, physical device, payment, fiscal or production flag admission. Android and staging NOT RUN.

## Baseline
Both prior main workflows green: mobile JavaScript #48047639218 and contracts #48047639197; backend verify #48047612740. Two prior PRs (#366/#253) merged and no other PRs open at session start.

## Implemented
- `src/features/catalog/InternalTerminalSearchPanel.tsx`: `onSubmitEditing` invokes existing guarded `load(false)`, `returnKeyType=search`.
- `__tests__/InternalTerminalSearchPanel.test.tsx`: light/dark Enter proof; invalid input, stale callback after query edit and triple Enter in-flight.
- Local Node/Jest, Android, physical scanner, staging: NOT RUN. Exact-head CI pending.

## Next
1. Implement minimal TextInput onSubmitEditing with guarded load(false).
2. Add component tests and run exact-head GitHub Actions.
3. Only merge on green JavaScript and source contracts, otherwise leave a precise checkpoint.
