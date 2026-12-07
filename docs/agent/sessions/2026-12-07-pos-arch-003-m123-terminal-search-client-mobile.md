# FAC POS Mobile | POS-ARCH-003 M1.23 terminal scoped INTERNAL product text search client

State: STARTED, 2026-12-07 UTC.
Actor: ChatGPT connected GitHub, no local checkout.
Mobile: kemallaydn/fac-pos-mobile; branch: feat/pos-arch-003-m123-terminal-search-client; baseline main: ae7f9703b30e0e5c736abe1ce5eaa1675dc4aa4b.
Backend main: ad5b3ab191b6454c8f55bb7c972faa0af84437e7; pending dependency backend PR #247 HEAD f1ff1a29372a23ae5aaa4149ab05f3e7b1dc0658, full Java25/PostgreSQL16 Verify IN_PROGRESS.
Tracking issues mobile #327, backend #178. At START: mobile open PR 0.
Goal: strictly typed opt-in, read-only INTERNAL text search client using backend #247 new default-OFF GET /api/v1/internal-catalog/items/search, with verified bearer and full merchant/store/terminal selector + trimmed 2..64 printable query + page and 1..20 limit. Exact scoped identity-only page, malformed/financial fields rejected, no hidden PMS/ERP routing or retries. Preserve existing manager-only internal list client.
No cashier UI live hookup or category approval, stock/price/tax, quote, payment, provider, fiscal or new feature enablement. Real Android/staging/device/terminal authority NOT RUN; backend #247 MUST merge first.
Local TS/ESLint/Jest/Node NOT RUN. Full exact-head mobile JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts SUCCESS + backend full CI/merge required for mobile squash.
NEXT: client and tests, docs, PR/CI; backend dependency gate.

## CHECKPOINT | IN_PROGRESS | 2026-12-07

- Implemented `src/infrastructure/http/PosApiClient.ts`: opt-in `searchInternalCatalog`, shared strict identity decoder with unchanged `listInternalProducts`, query/UUID/page/limit validation, no-store GET only.
- Added Jest `__tests__/InternalCatalogIdentitySearchClient.test.ts`, Node24 `tests/pos-internal-search-contract.test.mjs`, API_CONTRACTS and PROJECT_STATUS.
- Backend dependency PR #247 (initial HEAD `f1ff1a29372a23ae5aaa4149ab05f3e7b1dc0658`) CI not yet confirmed full green/merged; previous backend main `ad5b3ab191b6454c8f55bb7c972faa0af84437e7` SUCCESS push run #47833460147.
- Mobile main after prior #355 merge `ae7f9703b30e0e5c736abe1ce5eaa1675dc4aa4b`. Local JS/Jest/TypeScript/Android NOT RUN.
- NEXT: open mobile PR, verify exact-head JS and Source Contracts and backend #247 full CI/merge first. Never enable financial/stock/category approvals.
