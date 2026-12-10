# POS-ARCH-003 M2 | Verified admin INTERNAL product list (mobile)

[Scoped mobile #330](https://github.com/kemallaydn/fac-pos-mobile/issues/330) under [mobile multi-source epic #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327). Backend [B1.3 #183](https://github.com/kemallaydn/fac-pos-backend/issues/183) / [PR #184](https://github.com/kemallaydn/fac-pos-backend/pull/184) **MERGED** after exact-head full Java25/Postgres CI #46673994517 SUCCESS (543/543), backend main `5415cbafd282e55e1bb7223572d3b992019c3976`. Internal catalog remains default OFF; this is source integration, not automatic runtime activation.

## Contract and guardrails

- `createPosApiClient(...).listInternalProducts`: one explicit authenticated GET `/api/v1/internal-catalog/products?merchantId=...&storeId=...&page=0&limit=20`; values 0..1000,1..50; receives **200** `{merchantId,storeId,page,limit,hasNext,products:[{id,sku,description,barcodes:[string]}]}`. Adds `Cache-Control: no-store` to the request and backend response. Strict exact field list, matching scope, UUID, string barcode leading zeros, duplicate/unknown SKU or aliases rejected; no price/stock/VAT/tax/provider fields or monetary promise.
- Optional `InternalCatalogListPanel` in **Başlangıç** beside M1 registration, only for verified OWNER/MANAGER + selected authorized store, never CASHIER/AUDITOR/expired or foreign merchant. Does NOT fetch on mount. Manual load/refresh and page-at-a-time add; deduplicates IDs and aliases across pages. Display first three barcodes and alias count for legibility; all DTO aliases remain available in memory only while in focus. No direct PMS, no terminal activation, no purchase flow.
- When token/role/actor/store/server/baseURL/context changes, the list is rendered empty immediately, old A→B→A async result is ignored by reference-epoch and token checks. Backgrounding revokes pending read and clears identities. Inconsistent/unauthorized server data clears old page and shows an explicit error; transient network failure never fabricates a product. No local on-disk catalog cache or auto-retry.
- This list is an **administrative identity-only projection**, not live price, inventory reservation, quote, sale, external/hybrid authority or an approved financial product. Product add requires explicit human action and backend flag; to see newly created rows, use Refresh.

## Tests and acceptance

- `__tests__/InternalProductListClient.test.ts`: strict URL, JWT, no-store GET, exact response, leading-zero and alias preservation, default page/limit, malformed/cross-tenant/price/stock/duplicate rejection, 401/403/404/500 and offline one-shot.
- `__tests__/InternalCatalogListPanel.test.tsx`: both themes, manual fetch, owner/manager visibility, cashier/auditor and foreign/expired hide, bounded multi-pages, duplicate-page clear, rapid taps, A→B→A old response, in-place bearer mutation, 403 revoke.
- Full same-HEAD mobile TS/ESLint/Jest/HTTPS and source-contract CI required for merge. Device/TalkBack/physical scanner, real provider, PSP/TMS/fiscal, production onboarding/activation **NOT RUN**; parent mobile #327 and backend #178 remain OPEN.

## 2026-12-10 | Verified query/page action fence

Each accepted admin page stores the admitted search query. Pagination and row actions require the current rendered page generation and matching query; disabled or consumed load actions cannot replay a prior page, even if the same product ID appears in a newer result. An explicit first-page search can still use the latest text before React commits the input update (native Enter/scanner case), but it never appends old products. A confirmed product edit retires outstanding list reads and requires manual refresh. Three targeted Jest regressions authored; existing native input+Enter coverage retained. Exact-head JS/source CI required; physical-device testing not run. Historical #330 remains closed and parent #327 remains open.
