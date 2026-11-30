# POS-UX-047 | Origin-bound credentials and login completion

## START (2026-11-30T13:09:11.736Z)
- Mobile repo kemallaydn/fac-pos-mobile, branch fix/pos-ux-047-origin-scoped-login from main 9c9e850255a053b4a1d24bdecdd5c17833ca0fdf. Backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Open mobile/backend PRs 0 at START. Mobile main JS #46424309981 and Source Contracts #46424310039 SUCCESS.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/293. Previous POS-UX-046 #292 merged, 509/509 Jest PASS. Physical Android/PSP/scanner/staging/TalkBack/200%-font NOT RUN.
- Finding: PosSessionPanel.signIn checks generation on submit/logout/unmount but not on external baseUrl or session prop change. Old JWT/context may authenticate under changed HTTPS origin. This is a source-level security regression risk, no confirmed production incident.
- Goal: unique current origin+session scope and stale onPress credentials guard; revoke issued stale JWT on its original API client; preserve current login and local-first logout; no financial or native changes.
- Planned: src/features/session/PosSessionPanel.tsx, __tests__/PosLoginOriginScope.test.tsx, docs/design/POS_UX_047_LOGIN_ORIGIN_SCOPE.md, PROJECT_STATUS.md, this session.
- Local checkout, local TS/Jest/ESLint and physical Android/staging/provider NOT CHECKED/RUN. Merge gate: exact PR-head JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts both SUCCESS plus clean mergeability.