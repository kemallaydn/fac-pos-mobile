# LEG-006 / #75 — UI scope syntax guard

- STARTED: exact integrated candidate aebd4554edca198a8464061ffc35abf1b9483d80; main 1c93263914d2d8fdfc89f7fca99ae50d2edd1942; backend 26bec888163cdedc608522b1bea126a111bfdf8b. No CI dispatch.
- Existing HTTP verifiedAccessToken rejects blank and CR/LF values. UI session scope uses same syntax checks, type checks actor/context/expiry without granting server authority. Reject invalid object before rendering or using scope. No API/schema/session issuance/permission or money changes.
- Test blank, CRLF, malformed identity/context, expiry, unchanged valid actor. #75 and #159 remain open for actual staging and device acceptance.

## END — narrow source slice verified
- Source model 5/5, full 119/119 Jest suites / 2131 tests, 291/291 source contracts, TypeScript and diff-check PASS. Invalid bearer UI demotes operational routes; server remains source of auth. CI/Android/staging NOT RUN; no main merge or issue closure.
