# LEG-028 / #92 — draft action admission fence

- STARTED 2026-12-25; mobile main `1c93263914d2d8fdfc89f7fca99ae50d2edd1942`; backend main `26bec888163cdedc608522b1bea126a111bfdf8b`; independent branch. No CI dispatch.
- Scope: the existing approved versioned identity-draft GET/DELETE flows must bind native callbacks to the exact rendered actor/scope and confirmed active foreground; no new behavior from legacy SalesMainHeader, no change to financial or persistence authority. Preserve preview, two-read restore, exact version and no retry.
- Tests: non-active callbacks cannot delete; changed bearer/store values before a render cannot reuse old confirmations; late reply cannot restore. Actual hardware/staging acceptance separate; #92 stays open.

## END — source slice complete
- Full Jest 119/119 suites, 2117/2117 tests (38 in draft history), TypeScript and source contracts 289/289 passed; diff-check PASS. CI NOT RUN by user preference. No main merge, external acceptance, actual DELETE against live data or automatic retry. Next: verify physical Android foreground/retained callbacks and staged two-read restore; continue independent P0 task. #92 remains open.
