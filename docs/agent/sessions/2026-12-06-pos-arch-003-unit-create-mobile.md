# FAC POS Mobile Session — B1.20 manual unverified unit definition proposal form

- UTC date: 2026-12-06, state STARTED
- Agent: ChatGPT connected GitHub; local worktree/terminal unavailable.
- Branch feat/pos-arch-003-unit-proposal-create-mobile-20261206, mobile main SHA b572008beac9d08232018545bcf99bfa434d9719; backend current main 9ac01d0986bd984a2f7403bee08f1793d31d4760.
- Parent mobile epic #327, backend #178. Read-only unit UI #351 merged with green JS + Source Contracts as b572008beac9d08232018545bcf99bfa434d9719.
- Backend dependency #244 is OPEN and Java/PostgreSQL CI queued; default-OFF unit POST. Related #242 historical stock observation POST branch reconciled and queued. Do not merge mobile until backend #244 full CI green and merged, and mobile exact-head CI green.
- Scope: manual OWNER/MANAGER proposal form with uppercase 1..16 code, COUNT/MASS/VOLUME choice, integer 0..6 proposed fractional digits, strict single-shot typed POST; client must reject other tenant/APPROVED/scale/price/stock fields. Stale session and duplicate/uncertain write protections.
- Explicitly no approved scale, converted or sellable stock, pricing, checkout, fiscal/payment or provider/ERP activation. Default-OFF features unchanged. Local TypeScript/Jest/Android and device/staging NOT RUN.
- Next: add typed client, UI and negative tests, update status, open PR, inspect exact-head CI and backend dependencies.
