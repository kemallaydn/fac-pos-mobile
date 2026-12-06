# FAC POS Mobile Session | B1.21 manager stock count observation proposal

- UTC date: 2026-12-06, state STARTED; ChatGPT connected GitHub, no local worktree.
- Branch feat/pos-arch-003-stock-count-submit-mobile-20261206 from exact mobile main b572008beac9d08232018545bcf99bfa434d9719.
- Parent mobile #327, backend #178. Read-only historical stock observations #350 and unit proposals #351 have been merged in green CI. Backend #242 default-OFF stock observation POST is OPEN, reconciled after #243, exact-head CI pending; backend #244 unit creation POST OPEN, and mobile #352 unit creation form OPEN (separate branch).
- Goal: select only a server-listed active product, explicitly fetch and choose an UNVERIFIED same-merchant unit proposal, enter integer quantityAtoms 0..1e12, submit exactly one append-only default-OFF observation POST. Strict merchant/store/product/unit/quantity/status checks; unknown/write failure locks replay. Manual only; no live inventory.
- Explicit non-goals: approved units, certified scale, sellable/current/reserved stock, price, tax, quote, checkout, fiscal/payment, provider/ERP or flag activation. Real Android/staging/scanner/scale NOT RUN.
- Local JS/TypeScript/Jest/ESLint NOT RUN. Require exact-head JS + Source Contracts success and backend #242 verified main merge, plus conflict review with mobile #352 before squash.
- Next: typed API, manager product row UI and tests, status and handoff, PR.
