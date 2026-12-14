# POS-ARCH-003 #327 | Refresh the selected server-filtered history

## STARTED | 2026-12-14 UTC

Connected GitHub editor; no local checkout. Mobile main e6410339e1fac10b0917dbf2a82951cecef7dac8, JS 49280418903 and Source Contracts 49280418632 SUCCESS. Backend main 6104031c9290db5bb540273cf1da25a589747f64 (#303 exact-head 989/989 SUCCESS), merge CI 49285372367 in progress. Both PR queues empty at baseline. Resume #436 / backend #302: the server filter is exact product/unit; current main refresh always drops the server filter, forcing repeated selection even for a successful empty result. Make manual refresh contextual: restart the same verified pair at page zero, discard prior pages and comparisons, preserve explicit all-history clear. Failure, session/role/store/background invalidation still clears all evidence. No new API, auto-fetch, fallback, write or stock/financial authority. Matched backend #302 required; old-server filter support still cannot be inferred from unchanged response shape. Full local JS/device/staging NOT RUN; require exact-head JS + Source Contracts SUCCESS. Expected changes: panel, Jest tests, project status and this session.

## PAUSED_CI

Panel 568bc6bd139ac0ac3312d8792c3ee20b51da3dbd, three Jest cases 6318bd4d80b7e86fda0d9f5d1756113713a6d72a, status updated. Manual refresh retains exact server pair and discards old pages; explicit clear queries all history. Failure clears evidence; no auto retry or fallback. Full local JS/device/staging NOT RUN. Require exact-head JS + Source Contracts, current-base and mergeability before squash. No operational stock/financial/provider or production changes.
