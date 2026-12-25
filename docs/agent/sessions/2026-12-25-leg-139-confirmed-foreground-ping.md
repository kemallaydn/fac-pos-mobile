# LEG-139 / #161 — confirmed foreground connectivity probe

- STARTED; exact integrated base 8d4052357eb9c0482c6a8330c4131fb57cdf5655; mobile main 1c93263914d2d8fdfc89f7fca99ae50d2edd1942, backend 26bec888163cdedc608522b1bea126a111bfdf8b. No CI dispatch.
- CashierConnectivityBanner documents confirmed foreground read-only anonymous GET. It previously treated unknown and extension as active and ignored these transitions. Only active is now admitted; all others suspend, retire callbacks and don't present late UP evidence. No financial request/retry, no API or schema changes.
- Tests initial unknown/extension, paused interval, transition and stale response. Staging/physical lifecycle acceptance separate; #161 stays open.

## END — narrow source slice verified
- Focused banner 34/34, combined 119/119 Jest suites / 2134 tests, 291/291 source contracts, TypeScript/diff-check PASS. No CI, staging, Android lifecycle device evidence or production change. #161 remains open.
