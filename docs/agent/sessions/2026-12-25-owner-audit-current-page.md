# POS-MOB-020 — exact OWNER audit read and cursor intent

- STARTED: integration 646bcdf84b4f989898e1682c5633554ae484d6ce. Existing backend keyset validation and mobile decoder already cover exact page order/cursors. UI may call retained previous page/old owner callback or display late data during unknown lifecycle. Reuse shared scope and foreground gate, retire page intent and hide old data on changes. Local filters remain client-side, no new API or audit mutation.
- Test late read before lifecycle event, old page callback after pagination, same-object bearer change and fresh explicit read. No external acceptance or provider.

## END
- Combined 119/119 Jest suites / 2162 tests, 294/294 Node contracts, TypeScript/diff-check and full ESLint 0 errors / 120 inherited warnings PASS. Old keyset callback, changed bearer and unknown foreground rejected; fresh manual read works. No main, CI, native/staging, external provider action.
