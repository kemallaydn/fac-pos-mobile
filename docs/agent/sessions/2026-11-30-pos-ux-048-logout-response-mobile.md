# POS-UX-048 | Old remote logout completion is isolated from new cashier

## START (2026-11-30T13:22:17.460Z)
- Repository: kemallaydn/fac-pos-mobile, branch fix/pos-ux-048-logout-response-scope from exact main fb154ff585e6bede826c5067078592740e838353. Backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Mobile/backend open PRs 0/0 at START.
- Main source-contract #46426753789 and JavaScript #46426753790 SUCCESS on exact main. Previous PR #294 POS-UX-047 merged, Jest 516/516. Physical Android, scanner, 200% font, TalkBack, staging and provider NOT RUN.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/295. Source observation: PosSessionPanel.signOut local-clears then awaits remote logout, but old promise success/failure always overwrites the component's notice; `signingOut` remains global until old result, blocking a newer cashier's logout. No observed production incident.
- Plan: protect response UI with unique scope epoch, login-attempt counter and exact logout request object; release old synchronous fence on session/origin change, while old finally cannot release newer request. Preserve local-first token disposal and existing logout failure notices.
- Planned: src/features/session/PosSessionPanel.tsx, __tests__/PosLogoutResponseScope.test.tsx, docs/design/POS_UX_048_LOGOUT_RESPONSE_SCOPE.md, PROJECT_STATUS.md, this session.
- Local checkout/uncommitted work NOT CHECKED. Local Jest/TS/ESLint and real Android/PSP/scanner/TalkBack/200%-font/staging NOT RUN at START. Exact current PR-head JS and Source Contracts SUCCESS mandatory prior to merge.
## CHECKPOINT (2026-11-30T13:23:37.751Z) | IN_PROGRESS
- Core source `src/features/session/PosSessionPanel.tsx` commit `5b5aa825bf537e27df753aa4512d86de4ac5e2bc`: render-scope epoch, logout request ownership, new login attempt fencing, old remote success/failure guards, old finally cannot unlock next cashier.
- Jest `__tests__/PosLogoutResponseScope.test.tsx` commit `320d1815498e510f3e7982911cb2ebf92c0408bf`: seven cases, both themes, cross-origin/new session, old vs new logout, A-B-A, fresh login, unmount. Existing safe manual logout suite untouched.
- Design `docs/design/POS_UX_048_LOGOUT_RESPONSE_SCOPE.md` commit `c5de92222aa63b0c0463278f127d3cf47b200c52`; status `85105f33caf578246031109607ffa4e165b56584`.
- Local TypeScript/Jest/ESLint not run. Actual Android/scanner/TalkBack/200%-font/staging/provider NOT RUN. No transaction, financial, backend or device authority changes.
- NEXT: create PR, inspect exact current-head JavaScript and Source Contracts, fix failing types/tests, squash only both finished SUCCESS and conflict free; independently verify new main CI.