# LEG-001 / #73 — retire login secrets and pending login on foreground loss

- STARTED: integrated base 89f09ce7e0df2056df6c31492950f5b85b8bca46; main 1c93263914d2d8fdfc89f7fca99ae50d2edd1942; backend 26bec888163cdedc608522b1bea126a111bfdf8b. No CI dispatch.
- Existing POS auth login/context/revoke contract unchanged. Foreground-only credential entry and submit, retire plaintext and pending request on loss of foreground, late issued bearer uses existing original API best-effort revoke. Retain signed-in manual logout semantics. No automatic retry or secret persistence. #73 stays open for staging.
- Test background typed password and stale native submit, pending login response after background, fresh active login. Tests entirely synthetic.

## END — narrow source slice verified
- 17 focused login tests; full combined 119/119 suites / 2143 Jest tests, 291/291 source contracts, TypeScript/diff-check PASS. Two existing login-consuming test fixtures explicitly set active AppState; no assertions weakened. CI/staging/physical NOT RUN; #73 remains open. No live auth or main merge.
