# POS-ARCH-003 M1.30 | Yönetici onaysız birim dönüşüm geçmişi ekranı

## START | STARTED | 2026-12-07T21:55:28.415Z

- Agent: ChatGPT, connected GitHub editor (no checked-out local worktree).
- Repo: `kemallaydn/fac-pos-mobile`; branch `feat/pos-arch-003-m130-unverified-unit-conversion-preview` from exact mobile main `9e9b8bf4332abc04e6c2d49013d30c6a34a1b3e1`.
- Backend main: `657499133b823ce84a64bd59aeaf4b8cc4bafa89`; backend #251 merged; post-merge PostgreSQL16 Verify SUCCESS.
- Mobile #360 merged, current main JavaScript and Source Contracts SUCCESS; both repos had zero open PRs at START.
- Work item: [mobile #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327), related backend [#178](https://github.com/kemallaydn/fac-pos-backend/issues/178) and external authority blocker [#207](https://github.com/kemallaydn/fac-pos-backend/issues/207).
- Narrow scope: manual OWNER/MANAGER-only merchant-wide read of default-OFF `PROPOSED_UNVERIFIED` rational conversion candidates; paginated, exact ratio as decimal **strings**, session/store/role/source expiration and async response guards. Optional panel in internal product administration only. Display is NOT mathematical conversion.
- No new backend API, no POST/approval/published unit, price, stock/ledger, quote, Kasa, payment, tax, fiscal, provider or production flag change.
- Local Node/TypeScript/Jest/ESLint/Android/staging/merchant/device: NOT RUN at start; exact-head mobile workflows required before merge.
- NEXT 1) component + administrative wiring 2) light/dark/security/pagination Jest tests 3) docs/PR + exact-head CI.

## CHECKPOINT | IN_PROGRESS | 2026-12-08

- Implemented new `src/features/catalog/InternalUnitConversionProposalPanel.tsx`: manual only, privileged scoped 20/page GET, exact decimal-string rational display, duplicate ID/pair checks across pages, error-clears, no approved unit or stock.
- Wired panel into `src/features/catalog/InternalCatalogListPanel.tsx` without changing sales or pricing.
- Added `__tests__/InternalUnitConversionProposalPanel.test.tsx` with OWNER/MANAGER / denied roles, 2 palettes, duplicate tap/page ratios, offline/invalid responses, A-B-A/expiry/unmount and baseURL guards; updated `PROJECT_STATUS.md`.
- Work commits through `55b688be2ba82922a68f025879b36f5ec336b610`. Local tests NOT RUN: no local worktree / node tool. No hardware, staging, user data or provider access.
- Next: open PR; require exact HEAD JavaScript baseline and Source Contracts PASS, inspect diff/CI, squash only after both.
