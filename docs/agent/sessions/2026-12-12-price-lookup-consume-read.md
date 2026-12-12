# POS-UX-006 #174 / LEG-010 #78 | Consumed Fiyat Gör read actions

## STARTED | 2026-12-12 UTC

Connected GitHub editor; no local checkout. #421 merged after exact-head JS 2028/2028 and Source Contracts SUCCESS; mobile main `e8e298003965433a3d5035a6be6a9e388e14b038`, post-merge CI pending. #422 queued; backend main `825432d10a1b5e15da768f73b91ab8cc76761873` Verify pending; #297 queued. Frozen `mobile-sales-new@6e58d67e` PriceLookup/index.js lines 35,45–46,61–69,166,175 uses scanner/manual input, explicit search and clears/refocuses; no provider price/SDK authority inferred. Modern identity-only Fiyat Gör already checks in-flight requests, terminal/list and barcode intent; a retained enabled Enter/search/retry callback can issue another GET after its original request settles, even though input did not change. Reuse existing request generation at dispatch and publish a fresh render on admitted reads even when busy/result state batches back to the same values. Retire consumed old native handlers; preserve fresh intentional same-barcode reads and explicit GET retries. Add light/dark immediate success/failure regression. No price, basket, provider, API, native or financial changes. Full local JS/device/staging NOT RUN; exact-head JS/source required.

## PAUSED_CI

Source 3a727d4f and four light/dark Jest regressions 2b53f9c5 committed; request generation rejects consumed handlers, reducer publishes a new render even when the same result settles immediately. Fresh authorized explicit reads remain available; no automatic retries, no financial/provider/native/API changes. Full local JS/device/staging NOT RUN. Next: open PR and require exact-head JS and Source Contracts SUCCESS before squash, then verify main separately.
