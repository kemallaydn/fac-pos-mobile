# POS-UX-055 | AppShell basket native callback scope

## STARTED 2026-12-01 (GitHub-connected assistant)
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/317; partial legacy basket #90 remains OPEN.
- Verified mobile `main` `f0addaa980fbca391c70bc05c9c852a335718c11`; main JS #46643647597 SUCCESS 606/606 Jest; Source Contracts #46643647386 SUCCESS. Mobile open PRs zero.
- Backend `main` `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; backend CI #46271050548 SUCCESS, open backend PRs zero.
- Branch `fix/pos-ux-055-appshell-basket-epoch` from exact mobile main. GitHub connector only: no local checkout/uncommitted work inspected. Root AGENTS/AI_HANDOFF/SESSION_STATE/session protocol and project docs reviewed.
- Source-observed risk: AppShell `basket-undo-last`, and child `CatalogPanel` add/batch-add/quantity/clear/restore callbacks directly dispatch actions into the same basket reducer even when a retained callback belonged to an earlier session/store/route. Reducer `reset` itself cannot block a stale native callback after a NEW session has new history. Catalog has its own guards but AppShell needs a last defense.
- Scope: live `session`, captured access-token *value*, current verified merchant/store IDs, `baseUrl` and active route. Revoke old handlers synchronously on auth/logout/store switch and navigation away before React repaint; no render updates should re-authorize an older callback. Equivalent reselect of same store retains undo. Normal valid basket edit/add/undo and scanner/basket tests remain.
- Tests: `__tests__/PosBasketUndoShell.test.tsx` with retained callbacks over logout/new login and route change; store switch if test mock permits, no new financial status.
- No backend, SDK, price, stock, VAT, payment/PSP, fiscal, authorized hardware, staging or release changes. Physical Android, scanner, TalkBack/200%-font, provider certification NOT RUN. LEG #90 stays OPEN.
- Local TS/ESLint/Jest NOT RUN. Merge gate: exact CURRENT PR HEAD JS/TS/ESLint/full Jest/HTTPS and Source Contracts both completed SUCCESS; clean expected-SHA squash. Do not change 4 GiB disk preflight.

## NEXT
1. Implement AppShell basket handler fence; add current and retained-callback regressions.
2. Update architecture/status and this checkpoint; open small PR.
3. Confirm exact PR SHA CI, fix failures before squash; revalidate main CI and record legacy gating.
