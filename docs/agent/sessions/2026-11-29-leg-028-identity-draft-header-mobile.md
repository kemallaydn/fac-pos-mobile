# LEG-028 | Identity-only cashier basket status header | START

| Field | Current GitHub/source evidence |
| --- | --- |
| Agent | ChatGPT using connected GitHub source API |
| UTC / state | 2026-11-29T14:14:09.712Z / STARTED |
| Mobile branch/base | feat/leg-028-identity-draft-status-header / 46f302a3b1103227102f5320057fe00e3b3c0d5f |
| Backend main | 952ca9c99d7b0dae546d489c5cece2ad83a05ad5 |
| Open PRs | Mobile 0, Backend 0 before branch |
| Linked issue | https://github.com/kemallaydn/fac-pos-mobile/issues/92 (LEG-028, remains OPEN) |
| Pinned read-only legacy | mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/SalesMainHeader.js |
| Protocol | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md (live source/CI override stale docs) |

## Observed legacy and modern source

- `SalesMainHeader.js` renders title `SATIŞ`; right basket icon shows `cartReducer.totalItems.length` badge if >0 and invokes `basketHandler(true)`. Left button navigates Home; in an OTP-confirmed refund path it can call `releaseRefund()`, then clear cart, transaction totals and logs. These are **unverified financial/refund provider effects**, NOT appropriate for new POS.
- Modern `PosAppShell` Kasa `CashierWorkspace` uses the same volatile, **unpriced** `basketHistoryReducer` product identities, counts and disabled payment in CashierOverview/tablet and CashierHandheldDock/phone; no actual sale ID, finalized sale state, approved quote or real financial server status. The Kasa route already shows a heading but there is no strongly identified list state in the shared workspace header.
- `scoped` prop reflects verified current authenticated merchant/store session. If false, previous in-memory basket identities and quantities MUST not be shown.

## Narrow planned implementation

- Add one source-only `CashierIdentityDraftStatusHeader` rendered before Kasa columns for both phone and tablet, using `scoped` + the **existing** lines, no new client state. State is `OTURUM GEREKLİ` when unscoped, `BOŞ ÜRÜN LİSTESİ` when scoped empty, and `KAYDEDİLMEMİŞ LİSTE` when scoped nonempty; language always says `Satış başlatılmadı`. This MUST NOT infer a financial sale, quote, approved payment, transaction ID, server-durable saved draft or underlying HOLD/recovery. Unscoped never displays previous items or counts.
- Integrate once in CashierWorkspace for all responsive layouts without duplicating `cashier-line-count` / `cashier-payment-disabled` / `cashier-amount-unavailable`, altering basket reducer, session, backend or certified finance.
- New Jest tests for light/dark, empty/nonempty/unscoped, re-render after session/scope and basket update, no private IDs, phone/tablet one header, no added financial action; retain prior CashierOverview/App/HandheldDock tests.
- Canonical matrix LEG-028 N→P **partial identity-only status UI**, source note and append-only PROJECT_STATUS/IMPLEMENTATION_PLAN. Keep issue #92 OPEN for real backend sale lifecycle/transaction identity, persisted draft vs paid refund/VOID, auth/security and device/staging acceptance.
- Local Node/Android tests NOT RUN through GitHub source API; merge only if both exact current PR HEAD POS Mobile JavaScript baseline verification (TS/ESLint/Jest/HTTPS source) and POS Mobile source contracts completed SUCCESS, and PR mergeable.

## NEXT
1. Commit this START session before code.
2. Add header component/wiring/tests, source note + matrix/docs, PR.
3. Inspect exact-head CI and fix any failures, squash only green; keep LEG-028 OPEN.

## DURING checkpoint | 2026-11-29T14:16:10.260Z | Source/test/docs ready for exact-head Mobile CI

- Added `src/features/cashier/CashierIdentityDraftStatusHeader.tsx`: pure status `SCOPE_REQUIRED` overrides any nonempty previously held basket, `EMPTY`, `LOCAL_ONLY` with local-only permanence caveat. All state copy says `Satış başlatılmadı · Ödeme kapalı`. It does NOT expose local product identifiers, names, totals, fake backend transaction UUID or provider status.
- `src/features/cashier/CashierWorkspace.tsx`: mounts exactly one header above existing tablet/phone responsive columns via fragment. Existing `cashier-workspace` container, `CashierOverview`, phone external `CashierHandheldDock` and disabled payment unchanged, no second amount or count.
- Added `__tests__/Leg028CashierDraftStatusHeader.test.tsx`: scope/empty/volatile classification, light/dark, unscoped old basket privacy, empty/filled/expired scope transitions and shared phone/tablet render without duplicate disabled financial affordance.
- Added `docs/design/LEG_028_IDENTITY_DRAFT_STATUS_HEADER.md` with pinned old `SalesMainHeader.js` refund release behavior marked unapproved; canonical 145-row `docs/legacy-parity/FEATURE_MATRIX.md` LEG-028 N→P partial source UI, append-only PROJECT_STATUS.md and IMPLEMENTATION_PLAN.md. Session itself is eighth changed file. Most recent pre-PR commit `38f888ec6e0f97adfed19d3be7bec9fac80703eb`.
- JavaScript/Android tests locally NOT RUN through GitHub source-only tool; must require both exact-current-head `POS Mobile JavaScript baseline verification` and `POS Mobile source contracts` success + mergeable. No backend/provider/PSP/TMS/fiscal/API/SQL/SDK/financial changes. Keep mobile issue #92 OPEN for real authoritative backend sale ID/actor/refund and physical/staging/security.
- NEXT: create Refs #92 PR, inspect JS/TS/ESLint/Jest + source contracts on exact current HEAD. Fix any red test on same branch; squash only after both green.
