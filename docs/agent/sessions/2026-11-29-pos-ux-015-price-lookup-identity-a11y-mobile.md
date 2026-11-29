# POS-UX-015 | Fiyat Gör verified identity accessibility

State: STARTED, 2026-11-29. Branch: fix/pos-ux-015-price-lookup-identity-a11y. Mobile main de1e3f58a25a9b814c34d24d1abe22ea9b329ff1. Backend last observed main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Concurrent PR #233 HEAD ccefbb76e8838937561a6d97dffb62223126009b, exact-head CI queued. No backend open PR.

Refs #160 (LEG-137 accessibility) and #164 (Market Kasa UX). Source-only partial; do not close hardware acceptance.

## Observation
Fiyat Gör `PriceLookupPanel` currently renders a FOUND product as separate description/stockCode/barcode Text nodes, without a single TalkBack identity summary explaining that price and stock remain unverified. Product identity is not evidence of money, quote, stock or terminal readiness.

## Scope
Provide a single accessible native grouping with exact description, stock code, barcode and explicitly unverified price/stock, preserve existing `price-lookup-found` testID and read-only visible text. Keep all trusted session/store/terminal/barcode gates and `price-lookup-amount-unavailable` notice. Test light/dark identity, security state clearing and no payment behavior. No backend/native scanner/financial changes.

## Gates
Both exact-head source contracts and JavaScript baseline must be completed SUCCESS before squash merge; Android TalkBack/200% text/hardware scanner/provider staging NOT RUN. Preserve #233 code if it merges while this PR is waiting; revalidate exact head.


## DURING / CI gate

- Updated `PriceLookupPanel.tsx` FOUND identity View with `accessible`, role `text`, and accessible label containing entire product name, stock code, barcode and unverified price/stock. Original three visible Text children/testID untouched, no new action. Extended PriceLookupPanel Jest light/dark and logout scope revoke; no provider money or invoice. Both current-HEAD CI checks mandatory; Android TalkBack/200% font/scanner and staging NOT RUN.


## Reconcile after #233 merge (2026-11-29)
- Independent #233 passed both exact-head CI checks and squash merged onto mobile main at `2b3870bbdbb317375b356b45718df29d8edfd541`. The former POS-UX-015 branch head `cba1ee2377b302a0943d2c4e87e27161df12c900` had stale base and shared status/plan append conflicts.
- Prepared merge commit with BOTH parents old #234 branch and current main. Git tree starts from current main and applies only Fiyat Gör source/test/design/session plus the POS-UX-015 append-only documentation sections. #233 quantity-actions refactor, tests and #232 QuantityEditor fix preserved.
- Prior #234 CI on `cba1ee2377b302a0943d2c4e87e27161df12c900` STALE for squash; require BOTH exact merge HEAD CI completed SUCCESS. Physical TalkBack, 200% font, native scanner/provider NOT RUN.
