# POS-ARCH-003 M1.33 | LEG-017 partial: administrator product/category proposal history

## START | 2026-12-08T01:19:47.366Z | STARTED

- Actor: ChatGPT, connected GitHub editor; no local checked-out worktree, Node/Android SDK, or physical store devices.
- Mobile repo `kemallaydn/fac-pos-mobile`, branch `feat/leg-017-unverified-product-category-history` from verified main `d176f747c38171b72ba3d1ae133fcf806270b336`; backend `kemallaydn/fac-pos-backend` main `657499133b823ce84a64bd59aeaf4b8cc4bafa89`. Both repos had **zero open PRs** at start. Mobile push JS #47960314332 and Source Contracts #47960314480 SUCCESS. Backend Verify #47923383895 SUCCESS.
- Issues: mobile [LEG-017 #81](https://github.com/kemallaydn/fac-pos-mobile/issues/81), epic [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327), backend [#178](https://github.com/kemallaydn/fac-pos-backend/issues/178), authority [#207](https://github.com/kemallaydn/fac-pos-backend/issues/207).
- Frozen legacy source: `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js` calls `getItemCategories` and `getProductList(categoryNo:[-1])` via NetworkProxy/cache configuration on mount, not a verified current POS category contract. No approved category feed or category field in INTERNAL terminal search DTO.
- Backend `InternalCategoryProposalReadController` offers already-merged default-OFF **manager-only** `GET /api/v1/internal-category-proposals/products/{productId}` with `merchantId,storeId,page,limit`; service emits exact `{merchantId,storeId,productId,page,limit,hasNext,assignments:[{id,merchantId,originStoreId,productId,categoryId,status:'PROPOSED_UNVERIFIED'}]}`. The endpoint is source-only, no production-approved taxonomy.
- Narrow goal: add strict read-only mobile HTTP client + explicit manager per-product ONAYSIZ assignment history with local category navigation/filter over **only already loaded proposal history**, preserving exact session/scope guard and reject malformed/foreign/duplicate responses, no GET on mount or selection, no hidden N+1 requests. Reuse existing product admin selected item. Do **not** claim retail LEG-017 completion.
- No backend changes; no approved category, cashier category navigation, financial sale, basket, tax, price, stock, quote, payment, fiscal, native vendor or feature flag activation.
- Local TS/ESLint/Jest/Android/staging/device NOT RUN; require both exact-current PR head JavaScript baseline (TS/ESLint/Jest/HTTPS) and Source Contracts SUCCESS before SHA-locked squash.
- NEXT: implement client, UI/test, project/status and evidence documentation, open PR then evaluate exact-head CI; keep #81 OPEN for real category API and device/provider/operator acceptance.

## CHECKPOINT | IN_PROGRESS | 2026-12-08

- Added `src/infrastructure/http/PosApiClient.ts` strict explicit `listInternalProductCategoryProposalHistory` using **existing** authorized backend GET; duplicate category/ID, foreign merchant/store/product, unknown status, malformed and financial field fail-closed.
- Added `src/features/catalog/InternalProductCategoryHistoryPanel.tsx` and wired it under existing selected-product `InternalProductCategoryProposalPanel.tsx`. Manual read only, 20/page, local category history filter over returned IDs, OWNER/MANAGER role, expire/role/store/token/product/baseURL and lifecycle guards. No new backend fetch per row, no writes or retail taxonomy activation.
- Jest: new `__tests__/InternalProductCategoryHistoryClient.test.ts` (strict synthetic HTTP), `__tests__/InternalProductCategoryHistoryPanel.test.tsx` (light/dark, paging, stale/denied and local filtering), and existing product-category panel mount/no-autofetch regression.
- Docs: `API_CONTRACTS.md`, `PROJECT_STATUS.md`, legacy observed-vs-proposed source evidence and LEG-017 matrix N→P **only for partial admin foundation**.
- Latest staged commit `539b6a6cada7af578ab0461f7f249ff3fa774e6a`. Local TypeScript, ESLint, Jest, Node, Android, staging and devices are **NOT RUN**.
- NEXT: PR and exact-head CI: JavaScript (TypeScript/ESLint/Jest/HTTPS) + Source Contracts must both SUCCESS; if not, fix and re-run new SHA. Keep #81 OPEN for real cashier category browse and approved catalog/provider/device proof.
