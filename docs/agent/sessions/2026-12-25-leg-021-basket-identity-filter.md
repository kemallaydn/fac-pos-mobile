# LEG-021 / #85 — local identity basket search consistency

- STARTED: base integrated `e6b9b0f1617ac25a983e66409d85e3c0a38a194a`, main `1c93263914d2d8fdfc89f7fca99ae50d2edd1942`, backend `26bec888163cdedc608522b1bea126a111bfdf8b`. No CI dispatch.
- Existing local basket search used Turkish casing for both display descriptions and machine IDs. Match Turkish names and locale-invariant SKU/barcode strings independently, consistent with existing terminal identity filter. This is presentation-only; preserve literal IDs, leading-zero strings, separate rows, quantities and order. No change to scanner lookup, authority, API/DB or money. #85 remains open.
- Test ASCII I/i, Turkish I/ı and İ/i names, leading zeros and no mutation. Actual scanner/staging/device acceptance separately required.

## END — narrow source slice verified
- Focused model 9/9, full combined 119/119 Jest suites / 2128 tests, 290/290 source contracts including locale regression, TypeScript and diff-check PASS. CI/actual Android/scanner/staging NOT RUN. No deployment, main merge or issue closure.
