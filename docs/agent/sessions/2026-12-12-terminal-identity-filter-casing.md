# LEG-019 #82 / LEG-014 #80 | Terminal identity filter casing and loaded count

## STARTED 2026-12-12 UTC

Connected GitHub editor; no local checkout. Mobile main 551a7ab70f5824014ee74d027375b662f01606ef, source main SUCCESS; main JS attempt 3 queued after disk recovery. #414 exact head b4674ed19a42769faef71613fc942b61b1faf95e second JS run passed disk/install and TypeScript running; source SUCCESS. #415 e96fd98347ea5c5cab457da51da1849413f1cbfd retry queued; source SUCCESS. Backend #294 0fe0992f9707c91ecbb625472733359afab99a24 full Verify running. Refs #82/#80/#327. Frozen SalesMain/Small/ProductItems.js at 6e58d67e28e2383cfb5152a43b7ae5d874d92718 has category navigation and scanner barcode identity lookup; modern local suggestion picker remains identity-only. Current local filter lowercases descriptions and ASCII identifiers with Turkish locale; lower-case sku-fig can miss SKU-FIG, and matching alias preference has same defect. Use Turkish case for names and locale-independent case for identifiers, exact string priority and no numeric conversion. Reuse existing raw Unicode search validation while retaining existing invalid-edit rejection and batched event semantics. Add explicit loaded result count, no network or basket action. No financial, native, staging or provider changes. Full local suite NOT RUN; exact-head JS/source required. Append independent status note, avoid other pending PR hunks.

## PAUSED_CI

Corrected identifier matching and alias preview ranking without altering exact strings. Shared raw search validation rejects malformed UTF-16/C1 local input; prior valid filter/selection retained as existing invalid-input behavior. Added loaded count and three Jest cases covering both themes, Turkish/ASCII casing, exact and leading-zero aliases, literal filtering and invalid edits. No local full test; exact-head JS and source contracts required. Physical device/staging remain unverified. Next: check CI and merge only after success.

## Merge reconciliation

After #414 merged as 504e673232a020392877a6e21c5d3c8f250d3087, the two independent PROJECT_STATUS.md append hunks conflicted. Relocated only this PR's status entry beside existing terminal search notes, preserving original base text and all source/test code unchanged. New exact-head required CI; no force push.
