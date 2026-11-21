# POS-MOB-010 | Safe clear & protected draft restore

## Feature
- "Listeyi temizle" requires two explicit taps on the same unchanged basket identity/quantity snapshot. First tap warns about data loss; a separate "Vazgeç" cancels. A barcode scan, quantity change, saved draft restore or session/store/terminal switch invalidates old clear consent.
- A latest-draft restore never overwrites products added/edited while the GET is in progress. It captures the current basket snapshot before the call and compares after the response. A changed basket remains untouched and a readable warning explains that the restore was discarded.
- The restore "replace existing lines" confirmation also becomes invalid after a basket change, so a confirmation for a former product list cannot be reused.
- No new payment, price, inventory or fiscal API is involved; this hardens the nonmonetary cashier screen.
- Jest regression includes explicit double-confirm, cancel, changed-quantity invalidation and an asynchronous stale-response scenario.
- Physical touchscreen/scanner validation remains with the device owner. Merge only with successful exact-head TypeScript, ESLint, Jest and source contract CI.
