# FAC POS Mobile session — store scoped UNVERIFIED stock count observation preview

- Started UTC: 2026-12-06
- State: STARTED
- Agent: ChatGPT connected GitHub; local worktree/git status unavailable
- Repo: `kemallaydn/fac-pos-mobile`, branch: `feat/pos-arch-003-stock-observation-preview-mobile-20261206`
- Exact mobile main: `81d761449ab0e419ed587c15e83e05854373a73e`
- Backend main at START: `8dbc0fe5881cf4c3bb09774ea30dcc6ff1bfbcd1`
- Backend dependency PR: [#241](https://github.com/kemallaydn/fac-pos-backend/pull/241) (QUEUED, NOT MERGED): default-OFF historical observation GET routes; backed by existing MANAGE_CATALOG store-scoped service.
- Independent mobile product-category association PR #349 already merged as `81d761449ab0e419ed587c15e83e05854373a73e`.
- Linked issues: mobile #327 / backend #178.
- Deliver only explicit read-only admin preview of historical PROPOSED_UNVERIFIED store observations. No implicit network request; strict scope/record/status/quantity DTO validation, no-store, pagination, deny/UNKNOWN clearance and old session callback invalidation.
- Explicit non-goals: stock balance, sellable quantity, unit approval, reservation, priced quote, cashier, fiscal, PSP/device, or enabling production flags. Server feature OFF by default.
- Tests: local TS/ESLint/Jest/Android/staging NOT RUN; exact PR HEAD mobile JS + Source Contracts mandatory. Do not merge before backend #241 exact-head green and merged.
- Next: implement client+panel+tests, update status, open PR, inspect CI and leave exact-head checkpoint.
