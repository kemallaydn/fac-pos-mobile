# POS-ARCH-003 M3 | Versioned product identity edit and disable mobile

## STARTED 2026-12-02T11:31:59.161Z
- GitHub connector, mobile repo `kemallaydn/fac-pos-mobile`, verified mobile main `9025727d3ed7f0e32ee6e9c43a1345c74291fdd3`; dedicated branch `feat/pos-arch-003-m3-versioned-product-admin`, no open mobile PR. Backend main `1c055e34ee5d90a9b9a9e813eb50cc0bfe4daf97`.
- [Mobile scoped #332](https://github.com/kemallaydn/fac-pos-mobile/issues/332) under epic #327 OPEN. Backend required [B1.5 #187](https://github.com/kemallaydn/fac-pos-backend/issues/187) / [PR #188](https://github.com/kemallaydn/fac-pos-backend/pull/188) head `5524081da9cfe2c6ee17751dc3e969863326c6e7` currently full Java25/Postgres CI #46871947084 IN_PROGRESS, **NOT merged**.
- Read root AGENTS/AI_HANDOFF/SESSION_STATE/session protocol, existing M1/M2 Home forms, current PosApiClient strict JWT HTTPS/no-store, React Test Renderer Jest patterns and B1.5 backend OpenAPI contract.
- Scope: strict no-finance GET detail, PATCH description and POST disable, verified role/merchant/store, server version on every mutation and no hidden auto-retry, explicit confirm, unknown outcome lock, JWT/store/host/A→B→A and background invalidation. No cached price/stock/quote/PSP/provider.
- Local Node/TS/Jest NOT RUN; exact mobile JS/TypeScript/ESLint/Jest and Source Contracts CI SUCCESS required and backend B1.5 merged before any mobile merge. Real device/PSP/fiscal acceptance not run. Both epics OPEN.

## CHECKPOINTS

## CHECKPOINT 2026-12-02T11:36:16.264Z | M3 CLIENT, UI AND JEST SOURCE AUTHORED

- Backend B1.5 PR #188 exact Java25/PostgreSQL 563/563 SUCCESS, merged to `8957c8236d0c7dcbb7f7a4a4c5f6e24061acfb91`, scoped #187 closed. M3 backend dependency fulfilled.
- `PosApiClient` has typed strict six-field product admin detail, PATCH and disable; safe expectedVersion, one request, no-store, no hidden retry, throws on unexpected response. `InternalProductMutationPanel` enforces current owner/manager role, active selected store, verifies latest version before writes, explicit secondary disable confirmation and old callback/session/host/background revocation. Existing `InternalCatalogListPanel` offers an explicit **Ürünü yönet** action and clears old list on confirmed mutation.
- Jest client, UI and list integration tests added; `docs/architecture/POS_ARCH_003_M3_VERSIONED_PRODUCT_ADMIN_MOBILE.md`, plan/status updated. No mobile financial/provider/source mode changes. Local npm/Jest/TypeScript/ESLint NOT RUN; exact-head mobile JS/Source Contracts CI required. Parent #327/#178 remain OPEN.
