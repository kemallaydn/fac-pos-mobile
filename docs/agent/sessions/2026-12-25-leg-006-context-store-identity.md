# LEG-006 #75 — exact current context store identity

- STARTED: integration 1778c94bf0e2d9fbf5dcca0aabadb59787b92442. Backend V1 pos_stores UUID primary key globally and UNIQUE(merchant_id,code); backend agent hardens current context discovery. Mobile decoder previously checked store IDs within each merchant only. Reject cross-merchant duplicate UUID and exact same-merchant code, preserve valid cross-merchant same codes and equal display names/case. No new count cap, API/schema or terminal authority.
- Tests global UUID duplicates case-insensitive, exact same-merchant code duplicate, valid distinct codes and names across scopes.

## END
- 9/9 targeted Node, combined 119/119 Jest suites / 2164 tests, 298/298 Node contracts, 85/85 Python source/SQLite harness, TypeScript/diff-check and lint 0 errors/120 inherited warnings PASS. Exact duplicate UUID/codes rejected, valid distinct case/names/scope preserved. No main, CI, device/staging/production.
