# FAC POS Mobile session — merchant UNVERIFIED unit definition preview

- UTC date: 2026-12-06
- State: STARTED
- Repo: kemallaydn/fac-pos-mobile, branch feat/pos-arch-003-unverified-unit-preview-mobile-20261206, base mobile main 7504f32d72bf33ed4f1223cee77c3dd780ea5973
- Agent: ChatGPT, connected GitHub tools, no local worktree/CLI checkout
- Backend dependency: #243 merged green Java25/Postgres, backend main `9ac01d0986bd984a2f7403bee08f1793d31d4760`. Concurrent backend #242 stock observation POST is open, branch merged/reconciled, CI pending.
- Issues: mobile #327, backend #178.
- Goal: explicit read-only OWNER/MANAGER merchant-wide PROPOSED_UNVERIFIED unit proposal preview, strict HTTP DTO, no-cache and controlled pagination. UI displays unapproved dimensional precision for review; not a unit picker for live sales, stock, weighed barcode or PSP.
- Hard safety: no certification/approval of units, no stock balance, sale, tax, price, payment, ERP/provider, no production flag activation. Network must be user-triggered; stale scope and duplicate pages rejected.
- Local TypeScript/ESLint/Jest, Android/scanner/scale/staging NOT RUN; exact-head CI JavaScript + Source Contracts mandatory before merge.
- Next: implement typed client, admin-only panel, focused tests, status/session checkpoint, PR and CI verification.

## 2026-12-06 checkpoint | PAUSED_CI

- Implemented `src/infrastructure/http/PosApiClient.ts` strict `listInternalUnitProposals` and allowlisted no-store GET path, `src/features/catalog/InternalUnitProposalPanel.tsx` manual privileged merchant-wide proposal history, mounted from `InternalCatalogListPanel.tsx`.
- Added `__tests__/InternalUnitProposalClient.test.ts`, `__tests__/InternalUnitProposalPanel.test.tsx`, and parent `__tests__/InternalCatalogListPanel.test.tsx` integration. Updated `PROJECT_STATUS.md`.
- Latest implementation commit before checkpoint: `ed0d460cc48c6c5dc7403f3cd44de0f900dbedc8`. Local TypeScript, Jest, ESLint, Android/staging NOT RUN. Exact-head JS + Source Contracts Actions required.
- Backend #243 already merged green at `9ac01d0986bd984a2f7403bee08f1793d31d4760`. Concurrent #242 stock proposal submission was reconciled after a genuine overlap with #243 via a two-parent commit `cca4e64a3a4fc73445b71bbf62640e698e9d052d` (both code paths retained), current CI #47661499060 pending, not merged.
- Unit and stock proposal feature flags remain default OFF. No category/quantity approval, stock balance/adjustment, sale or payment.
- NEXT: open PR, get exact HEAD CI, fix errors, only squash merge successful source. Real device/merchant-scale certification still requires later independent proof.
