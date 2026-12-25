# LEG-007 / #76 — current manual logout intent

- STARTED: exact integrated base 136f1fc0ac4688861df21ffc3863939ee9155609; mobile main 1c93263914d2d8fdfc89f7fca99ae50d2edd1942; backend 26bec888163cdedc608522b1bea126a111bfdf8b. No CI dispatch.
- Existing local-first logout, optional nonempty basket confirmation and remote revoke preserved. First click must match current operator/store/basket state so prior empty basket can't skip warning, and remote revoke uses captured original bearer before local callback. No payment/sale recovery mutation or ambiguous retry. #76 remains open for staging/physical/provider evidence.
- Test stale empty→nonempty tap, fresh current confirm, immutable captured revoke. Synthetic client only.

## END — narrow source slice verified
- Focused logout/store confirmation 28/28, full combined 119/119 Jest suites / 2141 tests, 291/291 source contracts, TypeScript and diff-check PASS. CI/staging/device/provider NOT RUN. No actual logout, main merge or issue closure. Continue only ready independent UI/source tasks.
