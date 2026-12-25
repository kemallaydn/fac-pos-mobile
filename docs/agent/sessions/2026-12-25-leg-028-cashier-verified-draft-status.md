# LEG-028 #92 — verified UNPRICED draft status in Kasa header

- STARTED: integration 86f3021930a29c9152c5db32c001ff77f779c2ed. Existing header claims no saved draft even after real scoped save/restore acknowledgement; existing IdentityDraftPanel is source of truth. Publish last verified snapshot metadata and exact ordered identity fingerprint into the single Kasa header, with separate pending/unverified/dirty/local/empty states; clear on operator/store/terminal/route/lifecycle change or verified deletion. No new server/API/schema or financial sale/price/receipt authority, no cached persistence. Short ID only, no product IDs printed there. Device/partner acceptance intentionally deferred.
- Tests current user path save/restore acknowledgement, edited quantity, ambiguity, deletion/terminal/store/route scope, no money or duplicate basket; source tests only.

## END
- 5 actual Kasa entry-path tests pass including server save, changed list, timeout, recent/history explicit restore, verified deletion, route and foreground retirement. Combined 120/120 Jest suites / 2169 tests, 298/298 Node contracts, 85/85 Python SQLite/source harness, TypeScript/diff-check and lint 0 errors/120 inherited warnings PASS. No SDK/emulator/device work by user direction; #92 still open, no main/CI/production.
