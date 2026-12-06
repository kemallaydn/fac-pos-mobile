# FAC POS Mobile session | read-only unapproved category proposal preview

- UTC date: 2026-12-06
- State: STARTED
- Agent: ChatGPT, connected GitHub tools (no local worktree, git status unavailable)
- Repo: `kemallaydn/fac-pos-mobile`
- Branch: `feat/pos-arch-003-category-proposal-preview-mobile-20261206`; base main `c76a20f158d087f3d9520496b121af76416657db`
- Backend dependency: https://github.com/kemallaydn/fac-pos-backend/pull/239 (default-OFF category proposal GET, exact-head CI not yet verified)
- Linked mobile epic: https://github.com/kemallaydn/fac-pos-mobile/issues/327
- Previous completed search: backend #238 main `0082046150e9e6888fb29d7edda127ca61fd4a2d`, mobile #346 main `c76a20f158d087f3d9520496b121af76416657db`
- Scope: strict unapproved category proposal DTO/client, explicit refresh in authenticated OWNER/MANAGER internal admin catalog screen; no automatic request, scope-checked stale callbacks, no price/stock/sale.
- Hard boundaries: no external ERP/HYBRID; do not claim approved categories, production/physical/device completion; keep flags OFF.
- Tests: NOT RUN at start. Exact-head TypeScript/ESLint/Jest + Source Contracts required. Mobile Android physical/staging NOT RUN.
- NEXT: implement/test UI and API client, open PR, inspect CI, merge only when backend #239 is ready.
