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
