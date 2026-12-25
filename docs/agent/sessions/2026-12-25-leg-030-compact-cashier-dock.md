# LEG-030 #94 / LEG-131 #154 / LEG-137 #160 — compact handheld cashier dock

- STARTED: integration f25ba8db14d984d8ca41d8c10501e866ccc94ff8. Existing sticky phone summary is fully expanded whenever keyboard hidden, despite brief requiring collapsible one-handed layout and 200% text accommodation. Add operator presentation toggle, default compact at existing large-text threshold 1.6x, preserving count/status and single basket. Compact hides non-actionable payment button but explicitly displays payment closed and amount unavailable; expanded control remains disabled. Keyboard hide/show preserves user choice; current keyboard visible at mount suppresses dock. No new API/data/payment, no device test per user.

## END
- Compact/expanded choice, 1.6x default, private identity masked, exact live counts, no amount/checkout action, keyboard initially visible and hide/show persistence verified. Combined 120/120 Jest suites / 2174 tests, 298/298 Node contracts, 85/85 Python source/SQLite harness, TS/diff and lint 0 errors/120 inherited warnings PASS. Device/native not run per user, no main/production.
