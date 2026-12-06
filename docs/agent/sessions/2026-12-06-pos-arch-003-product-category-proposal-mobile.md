# FAC POS Mobile session — B1.14 product-category UNVERIFIED link

- UTC date: 2026-12-06
- State: STARTED
- Agent: ChatGPT connected GitHub tools, no local checkout/dirty-state access
- Repo: `kemallaydn/fac-pos-mobile`, branch `feat/pos-arch-003-product-category-proposal-mobile-20261206`
- Exact mobile main starting SHA: `65cf608b5edd3f05fe9b30c4e48c863a069ab9ab`
- Exact backend main SHA: `8dbc0fe5881cf4c3bb09774ea30dcc6ff1bfbcd1`
- Backend #240 / mobile #348 were squash merged after exact-head CI success. Backend new main verification 47655920423 still in progress; mobile main push verification 47655934742/47655934760 ongoing.
- Issue: mobile #327; backend #178.
- Existing source: admin product list and category proposal read/create panels; backend POST /api/v1/internal-category-proposals/products/{productId} records append-only unapproved association and uses service MANAGE_CATALOG authorization.
- Scope: explicit OWNER/MANAGER click on listed product, manual category read and choose one unapproved category, once-only scoped association proposal POST. Validate request/response strict merchant/store/product/category IDs and status; handle stale session, role changes, late callbacks and ambiguous writes.
- NOT scope: approved taxonomy, cashier category browse, price, stock, VAT, sale, ERP/provider, flag activation or physical device certification.
- Tests: local TS/ESLint/Jest/Android/staging NOT RUN; exact-head CI mandatory before merge.
- NEXT: add client, GUI, negative tests; record checkpoint; open PR; validate CI.

## Checkpoint | PAUSED_CI 2026-12-06
- Source: `src/infrastructure/http/PosApiClient.ts` adds strict `proposeInternalProductCategory` single-shot POST/201; `src/features/catalog/InternalProductCategoryProposalPanel.tsx` guarded manual read/explicit product-category submit; `src/features/catalog/InternalCatalogListPanel.tsx` adds admin product row selector with invalidation on search, scope and product mutation.
- Tests: `__tests__/InternalProductCategoryProposalClient.test.ts`, `__tests__/InternalProductCategoryProposalPanel.test.tsx`, and parent integration `__tests__/InternalCatalogListPanel.test.tsx`. `PROJECT_STATUS.md` updated.
- Implementation branch head before checkpoint `77c46a008efef192a0d3de3edfc2a529a418d8f5`.
- The first attempt to edit the API client had a JavaScript orchestration syntax error before any file write; successfully committed corrected content afterward. This was NOT a repository/CI failure.
- Backend relevant #240 already merged and branch main `8dbc0fe5881cf4c3bb09774ea30dcc6ff1bfbcd1`; backend push CI was still running at start. Mobile base main `65cf608b5edd3f05fe9b30c4e48c863a069ab9ab`.
- Tests local: NOT RUN. Exact-head mobile JS and Source Contracts required. Real Android/scanner/scale/provider and staging NOT RUN. No price, stock, tax, payment or category publication flag changed.
- NEXT: create PR, inspect exact HEAD CI; fix any failures; squash merge after SUCCESS and diff/security review. If queued, leave a PR comment with exact SHA/CI.
