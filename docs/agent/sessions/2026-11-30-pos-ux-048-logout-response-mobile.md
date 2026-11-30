# POS-UX-048 | Old remote logout completion is isolated from new cashier

## START (2026-11-30T13:22:17.460Z)
- Repository: kemallaydn/fac-pos-mobile, branch fix/pos-ux-048-logout-response-scope from exact main fb154ff585e6bede826c5067078592740e838353. Backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Mobile/backend open PRs 0/0 at START.
- Main source-contract #46426753789 and JavaScript #46426753790 SUCCESS on exact main. Previous PR #294 POS-UX-047 merged, Jest 516/516. Physical Android, scanner, 200% font, TalkBack, staging and provider NOT RUN.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/295. Source observation: PosSessionPanel.signOut local-clears then awaits remote logout, but old promise success/failure always overwrites the component's notice; `signingOut` remains global until old result, blocking a newer cashier's logout. No observed production incident.
- Plan: protect response UI with unique scope epoch, login-attempt counter and exact logout request object; release old synchronous fence on session/origin change, while old finally cannot release newer request. Preserve local-first token disposal and existing logout failure notices.
- Planned: src/features/session/PosSessionPanel.tsx, __tests__/PosLogoutResponseScope.test.tsx, docs/design/POS_UX_048_LOGOUT_RESPONSE_SCOPE.md, PROJECT_STATUS.md, this session.
- Local checkout/uncommitted work NOT CHECKED. Local Jest/TS/ESLint and real Android/PSP/scanner/TalkBack/200%-font/staging NOT RUN at START. Exact current PR-head JS and Source Contracts SUCCESS mandatory prior to merge.