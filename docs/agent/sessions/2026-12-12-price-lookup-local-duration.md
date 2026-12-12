# LEG-142 #162 / POS-UX-006 #174 | Local Fiyat Gör request duration

## STARTED | 2026-12-12 UTC

Connected GitHub editor, no local checkout. Mobile main `e1931fcaca80b37eb6551107c26a8fc99514ffe3` after #423 exact-head JS 2035/2035 and Source Contracts SUCCESS; post-merge tests pending. #422 combined head `641efad99ffb8a732e73cc58cd6a3a2029d63d98` JS pending/source queued. Backend main `825432d10a1b5e15da768f73b91ab8cc76761873` Verify 968/968 SUCCESS, #297 queued/#298 running. Frozen SalesMain/Small/index.js contains no scanner timing telemetry; PriceLookup/index.js lines 35–46,61–69 uses scanner/manual lookup and focus. Existing modern Kasa shows approximate local request duration via catalogLookupDurationModel. Reuse that model for Fiyat Gör: show only bounded current-generation completion time, clear on any new read, edit, terminal/store/session/origin change; do not show denied/configuration errors as measured network latency. No extra GET, telemetry, logs, hardware/price/payment claim, native/dependency/API changes. Light/dark and stale-read regressions. Full local/device/staging NOT RUN; exact-head JS and Source Contracts required.

## PAUSED_CI

Source `4cba770c`, four Jest regressions `28181ced` committed. Reuses bounded local clock; current request generation fences timing and existing scope guards remain authoritative. Tests cover both themes, explicit network retry vs denial, old-session completion. Local full JS/device/staging NOT RUN. Next: open PR, require exact-head JS and Source Contracts SUCCESS, squash only if mergeable, verify main separately. Real scanner timing, device acceptance and financial gates unchanged.
