# POS-REF-001 / #177 — exact terminal actor scope

- STARTED: integrated base 614f188a6cfdac032f2f8b816655a11e9169b6e4; mobile main 1c93263914d2d8fdfc89f7fca99ae50d2edd1942; backend 26bec888163cdedc608522b1bea126a111bfdf8b. No CI dispatch.
- Existing shared terminal eligibility read binds original bearer and merchant/store. Capture actor, expiry and context/role evidence too so reused JS object cannot expose previous list/callbacks when authorization snapshot changes. Preserve existing exact ID/code and frozen candidate list, no pairing/payment authority or API/schema changes. #177 stays open.
- Test in-place actor/context replacement and role downgrade with unchanged token/store, delayed read and old selection; real pairing, physical and staging acceptance separate.

## END — narrow scope source slice verified
- 10/10 pure loader and 3/3 eligible candidate tests; combined 119/119 Jest suites / 2144 tests, 293/293 source contracts, TypeScript/diff-check PASS. Existing partial-session notice fixture remains supported without granting eligibility. CI, staging/device pairing NOT RUN. No main merge or issue closure.
