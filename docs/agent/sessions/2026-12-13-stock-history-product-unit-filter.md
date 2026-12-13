# POS-ARCH-003 #327 | Loaded stock observation product/unit filter

## STARTED | 2026-12-13 UTC

Connected GitHub editor; no local checkout. Mobile main `35b6eb2de14d49f335acb33ef51a7f03875e773f` JS 2069/2069 and Source Contracts SUCCESS. #434 repaired head e417cdbd JS 49142388898 running, source 49142388884 queued; separate comparison panel work. Backend main `4d60ad0f` post-merge Verify 49139670115 retry running after a test PostgreSQL authentication failure; #301 exact-head 982/982 PASS. Current InternalStockObservationPanel loads manual store history and comparison accepts two compatible loaded identities. Add explicit local product + unit pair filter selected from existing rows, show matching/loaded count, preserve filter through manual pagination, clear on refresh/error/scope, and restrict comparison list to filtered rows. Keep stable derived rows across unrelated renders. No new query or API/stock authority. Test stale callbacks, page retention, reset and exact unit grouping. Full local JS/device/staging NOT RUN; exact-head JS + Source Contracts required.

## PAUSED_CI

Source `0dc47747`, three Jest cases and AppState fixture `d7c3b704`, project status updated. Exact product/unit local grouping, matching/loaded count, filter continuity on manual more, reset on refresh/error/scope/background and filtered comparison rows. Local full JS/device/staging NOT RUN. Require exact-head JS + Source Contracts SUCCESS, current base and mergeability before squash. No additional HTTP or actual stock/financial authority.
