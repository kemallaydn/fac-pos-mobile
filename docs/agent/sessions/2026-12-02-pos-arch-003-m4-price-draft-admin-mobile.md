# POS-ARCH-003 M4 | Unapproved price DRAFT admin mobile client

## STARTED 2026-12-02T12:01:13.079Z
- GitHub connector; mobile repo `kemallaydn/fac-pos-mobile` branch `feat/pos-arch-003-m4-price-draft-admin-mobile` from verified main `42805d1ee64b8194f50b9c89991fe89a18aa1fdd`, no open mobile PR at START; backend main `c5d27ab9258f222bfca0289a6ea70727435d5bc6` after B1.6 #190 Java25/Postgres 576/576 success.
- Scoped [mobile issue #334](https://github.com/kemallaydn/fac-pos-mobile/issues/334), parent mobile epic #327 OPEN. Required backend [B1.7 #191](https://github.com/kemallaydn/fac-pos-backend/issues/191) / [PR #192](https://github.com/kemallaydn/fac-pos-backend/pull/192), final HEAD not yet CI-green or merged. Backend now includes scoped admin lookup by merchant+store+product+currency to recover draft UUID after app restart, plus create/getById/revise; all price data DRAFT-only, HTTP amount/version canonical decimal STRING (no IEEE-754).
- Read mandatory AGENTS, AI_HANDOFF, SESSION_STATE, session protocol, existing M3 product list/admin panel and typed PosApiClient; price draft backend OpenAPI/conditional controllers. Local npm/TS/Jest not run; exact mobile PR-head JS/Source Contracts CI must SUCCESS and backend #192 merged first before mobile merge. No physical Android/provider/PSP/fiscal authorization.
- M4 scope: type-safe admin draft HTTP, authorized OWNER/MANAGER voluntary admin form tied to verified merchant/store/product, explicit currency+scale and exact canonical minor units, lookup old DRAFT, CAS revision and no retries, no-sellability warning, stale scope A-B-A/background/unknown outcome fencing. No cashier price display, VAT, stock or payment.

## CHECKPOINTS
