# POS-ARCH-003 M1 | INTERNAL product identity admin screen

## STARTED 2026-12-01T14:38:52.427Z
- Repo `kemallaydn/fac-pos-mobile`; branch `feat/pos-arch-003-m1-internal-product-admin-mobile`, exact verified mobile main `ac7db24ade28e471470c1853a114da6562d98985`; no open mobile PRs before branch; scoped [issue #328](https://github.com/kemallaydn/fac-pos-mobile/issues/328) under still-OPEN [mobile epic #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327).
- Backend counterpart [issue #181](https://github.com/kemallaydn/fac-pos-backend/issues/181) / [PR #182](https://github.com/kemallaydn/fac-pos-backend/pull/182): default-OFF OWNER/MANAGER POST identity-only product registration, exact Java25/PostgreSQL latest PR HEAD `5e9ebc62803bb07055b56e71ec986047c405eca2` CI #46669337332 IN_PROGRESS, **NOT merged**. Backend main still `310bd0315fd59f38e393824f7c052796e2360a66`.
- Read root AGENTS, AI_HANDOFF, SESSION_STATE, mandatory session protocol and multi-source mobile ADR; inspected AppShell Home, verified session scope, current no financial route, existing PosApiClient request/HTTP envelope and owner panels.
- Scope: typed authenticated non-financial `201` POST API + bounded light/dark OWNER/MANAGER UI in Home. Exact five-field request and five-field response, UUID matches, no fake price/stock/units or provider selection, no duplicate click/retry, no stale response after logout/store/baseURL/role/bearer change. Backend gate defaults OFF, may return unavailable. **No mobile-provided source authority** or actual sale.
- Tests Jest, TypeScript, ESLint, source contracts; PR merge requires exact mobile head CI and backend #182 fully green/merged. No physical Android/PSP/fiscal claims. Parent epic remains OPEN.

## CHECKPOINTS
