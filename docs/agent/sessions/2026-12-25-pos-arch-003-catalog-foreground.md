# POS-ARCH-003 / #327 — confirmed foreground catalog reads

- STARTED 2026-12-25; mobile main `1c93263914d2d8fdfc89f7fca99ae50d2edd1942`. Separate cloud checkout, clean start. No CI dispatch.
- Objective: existing explicit OWNER/MANAGER internal identity list must reject native search/refresh and selection callbacks if foreground is not confirmed. The stock history peer already enforces AppState.active. No new legacy behavior, no endpoint/schema/financial/provider authority, no activation. #327 remains open.
- Regression: non-active states deny reads; foreground resumes manual reads; late response during lifecycle transition cannot show old identity. Existing scope, error and duplicate guards remain.
- External gate: actual physical Android lifecycle/scanner and staging not verified. No user credentials or data in tests.

## END — narrow source slice completed

- Partner main verified `26bec888163cdedc608522b1bea126a111bfdf8b`; no cross-repo contract change.
- 41/41 target Jest, full 119/119 suites and 2116/2116 tests, TypeScript noEmit, source contracts 289/289 passed locally. CI NOT RUN (user requested local test workflow). Actual device/staging NOT RUN. No main merge; #327 remains open.
- Next: continue independent P0 basket/catalog tasks; physical lifecycle, scanner and staging remain separate gates.
