# LEG-001 #73 / LEG-006 #75 — exact authentication expiry instant

- STARTED: integration eead3b1e18d3f984bb32e305bf2fa9a81b030d6f. Backend PosPasswordLoginResponse carries Java Instant. Mobile login DTO and scope/timer currently accept any Date.parse-normalized timestamp, including date-only and impossible calendar dates. Reuse existing strict ISO instant validator already used for evidence/draft history. Preserve valid offsets/fractions, timer bounds, server-auth authority and volatile session only.
- Test login readback, scope validity and timer for malformed parseable dates; no auto retry or API/state schema changes.

## END
- 14/14 targeted Node, combined 119/119 Jest suites / 2164 tests, 296/296 Node contracts, 85/85 Python source/SQLite harness, TypeScript/diff-check and lint 0 errors/120 inherited warnings PASS. Valid offset/fractions and bounded timer preserved; no main, CI, device/production/partner acceptance.
