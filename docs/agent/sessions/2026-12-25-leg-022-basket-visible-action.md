# LEG-022 / #86 — basket search presentation guard

- STARTED 2026-12-25, base exact consolidated source `e15574fe7b7ccb504f95e86154699ba05b3f6813`; main `1c93263914d2d8fdfc89f7fca99ae50d2edd1942`; partner main `26bec888163cdedc608522b1bea126a111bfdf8b`. Separate candidate, no CI.
- Existing local unpriced row remove/quantity controls use exact row and scope. Hidden results can preserve same row identity in basket yet stale native press acts. Bind actions to actual search generation, advance synchronously on real edit; repeated same input and batched A-B-A retain working current controls. No new endpoint/schema/sale cancellation or undo change. #86 stays open for authorization/device gates.
- Test hidden removal and A-B-A stale callback, verify current controls still work and no remote writes. No staging/physical claims.

## END — narrow source slice and combined regression complete
- Focused stale quantity/sort 10/10; combined full 119/119 suites / 2127 tests; TypeScript, 289/289 source contracts, scoped lint 0 errors (6 existing warnings), diff-check PASS. CI, Android, staging NOT RUN. No main merge or money authority. #86 remains open.
