# POS-ARCH-003 M1 | INTERNAL product identity admin screen

## STARTED 2026-12-01T14:38:52.427Z
- Repo `kemallaydn/fac-pos-mobile`; branch `feat/pos-arch-003-m1-internal-product-admin-mobile`, exact verified mobile main `ac7db24ade28e471470c1853a114da6562d98985`; no open mobile PRs before branch; scoped [issue #328](https://github.com/kemallaydn/fac-pos-mobile/issues/328) under still-OPEN [mobile epic #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327).
- Backend counterpart [issue #181](https://github.com/kemallaydn/fac-pos-backend/issues/181) / [PR #182](https://github.com/kemallaydn/fac-pos-backend/pull/182): default-OFF OWNER/MANAGER POST identity-only product registration, exact Java25/PostgreSQL latest PR HEAD `5e9ebc62803bb07055b56e71ec986047c405eca2` CI #46669337332 IN_PROGRESS, **NOT merged**. Backend main still `310bd0315fd59f38e393824f7c052796e2360a66`.
- Read root AGENTS, AI_HANDOFF, SESSION_STATE, mandatory session protocol and multi-source mobile ADR; inspected AppShell Home, verified session scope, current no financial route, existing PosApiClient request/HTTP envelope and owner panels.
- Scope: typed authenticated non-financial `201` POST API + bounded light/dark OWNER/MANAGER UI in Home. Exact five-field request and five-field response, UUID matches, no fake price/stock/units or provider selection, no duplicate click/retry, no stale response after logout/store/baseURL/role/bearer change. Backend gate defaults OFF, may return unavailable. **No mobile-provided source authority** or actual sale.
- Tests Jest, TypeScript, ESLint, source contracts; PR merge requires exact mobile head CI and backend #182 fully green/merged. No physical Android/PSP/fiscal claims. Parent epic remains OPEN.

## CHECKPOINTS

## CHECKPOINT 2026-12-01T14:42:51.554Z | MOBILE SOURCE WRITTEN / CI NOT RUN

- Added typed `InternalProductRegistration` request and `InternalRegisteredProduct` response in `src/infrastructure/http/PosApiClient.ts`. Exact one POST/201/no-store, strictly five fields, merchant/description/SKU/barcode and UUID check; no request retry.
- Added `src/features/catalog/InternalProductAdminPanel.tsx` optional OWNER/MANAGER Home form, backend feature remains default-OFF. AppShell conditional authenticated scope; immediate duplicate-tap and unknown-outcome lock; old session/store/role/bearer input callbacks and stale HTTP responses cannot become new identity success.
- Added client and React screen Jest tests plus `docs/architecture/POS_ARCH_003_M1_INTERNAL_PRODUCT_ADMIN_MOBILE.md` and status/plan. No client PMS source choice, no price/stock/tax/payment data, no provider/scanner/device activation. Local JS tests NOT RUN; mobile exact HEAD JS+Source Contract CI required. Backend PR #182 still open/CI under repair; do not merge mobile until backend contracts are merged.
