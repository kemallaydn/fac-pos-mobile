# LEG-028 #92 | Local draft reference filter

## STARTED | 2026-12-12 UTC

Connected GitHub editor; no local checkout. Mobile #418 merged at `c94198a887dce05f298597bff46c5580fc4f7bc1` after exact-head 2018/2018 Jest and TS/ESLint/HTTPS/source SUCCESS, main CI pending. Mobile #419 queued; backend #295/#296 queued; backend main PostgreSQL Verify in progress. Frozen SalesMain/Small/SalesMainHeader.js observations documented in prior LEG-028 session: basket navigation/count, no legacy saved-draft search contract inferred. Modern own-draft metadata list already supports exact scoped keyset paging and explicit versioned restore/delete confirmations. Add optional local case-insensitive literal UUID-reference fragment filter for the currently loaded page only, with distinct invalid/no-match text and visible page navigation. Editing clears transient confirmation/preview, retires old row handlers, and never sends HTTP or mutates a draft/basket. Reset on page refresh/change, delete, scope/background. Full local/device/staging NOT RUN. No API/finance/provider/native changes. Exact-head JS/source required.

## PAUSED_CI

Source f94d718c, batched filter render fence 0253ed19, three Jest cases b926cc52, strict reference character guard 3a5c3914, status 6dc51399 committed. Filter remains local to each loaded page; editing cancels pending confirmation/preview and revokes old row actions. Page/refresh/scope/background/deletion reset, no new HTTP or basket mutation. Full local JS/device/staging NOT RUN. Next: open PR, require exact-head JavaScript and Source Contracts SUCCESS, squash if green, verify main separately. No financial/provider/native/API authority changes.
