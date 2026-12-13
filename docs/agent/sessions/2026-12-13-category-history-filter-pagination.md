# LEG-017 #81 / POS-ARCH-003 #327 | Category history filter continuity

## STARTED | 2026-12-13 UTC

Connected GitHub editor; no local checkout. Mobile main `2d699effea60400f5e39537ca7971ec4eae2bbf9`; #428 JS 2055/2055 SUCCESS/source queued. Backend main `5909348f` Verify 973/973 SUCCESS; #299 in progress, #300 queued. Frozen legacy `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js` loads categories and caches category/product data (lines 46–62, 132–163). Current admin relationship history is only PROPOSED_UNVERIFIED, not active taxonomy. It clears the selected loaded-category filter when requesting the next page. Preserve the filter on successful explicit pagination, clear on refresh/failure/scope, show loaded-only matching count, reject busy/disabled filter and read callbacks. No new network or mutation, no approved category, price, stock or provider authority. Jest regressions for light/dark, stale callbacks and failure. Local full JS/device/staging NOT RUN; exact-head JS + Source Contracts required.

## PAUSED_CI

Source `e5f36367`, three regressions `4befec7a`. Preserve filter on more; fresh refresh/error clears it. Loaded-only count, disabled read/filter callback guard; no extra requests. Incorporate #428 main `8a12f1fe` (exact-head 2055/2055 JS and source SUCCESS) before opening. Full local suite/device/staging NOT RUN. Require new exact-head JS and Source Contracts SUCCESS before squash. No approved taxonomy or financial/provider authority.
