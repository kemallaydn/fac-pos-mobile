# POS-UX-056 | Kasa reachability retry A-B-A origin epoch

## STARTED 2026-12-01, GitHub connector only
- Issue #319 https://github.com/kemallaydn/fac-pos-mobile/issues/319; partial legacy network #161 remains OPEN.
- Verified mobile main `f0addaa980fbca391c70bc05c9c852a335718c11`, main JavaScript #46643647597 SUCCESS 606/606 Jest, source #46643647386 SUCCESS. Backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`, last backend CI SUCCESS.
- Concurrent unrelated mobile PR #318 current HEAD `85b6c4a6e3c9141339c37a81b8b65da68eab5616`, queued JS #46647993536 and Source Contracts #46647993679 at first check. Its AppShell basket scope files do not intersect this banner/test edit. Shared status edits MUST be append-only here.
- Branch `fix/pos-ux-056-cashier-ping-aba-scope` based on latest verified mobile main. No local checkout or uncommitted Git workspace inspected; all source writes through GitHub.
- Source risk: `CashierConnectivityBanner` guards retained retry handlers only by comparing current/old URL strings and active/inFlight. After A->B->A in the same mounted component, an old A retry handler can issue an additional anonymous read-only ping once the new A check finishes. This is not a payment risk or reported incident.
- Goal: unique origin-change scope object on render and event-time equality fence; ensure stale A after A-B-A cannot ping, but newest A manual retry and foreground polling still work. Preserve unmount/background cancellation and no pricing/payment.
- Light/dark renderer tests A->B->A, old retry inert vs new retry, no duplicate in-flight, no payment claims.
- Backend, SDK, payments, fiscal, stock/price/VAT, session/auth and provider access unchanged. Physical Android/scanner/200% font/TalkBack and provider staging NOT RUN. #161 stays OPEN.
- Local TS/ESLint/Jest NOT RUN; exact-current-head JS/TS/ESLint/full Jest/HTTPS and Source Contracts completed SUCCESS required, clean expected-SHA squash after reconciling #318.

## NEXT
1. Implement unique ping origin epoch, add two theme regressions.
2. Document and open independent PR, inspect both exact-head checks.
3. Merge only proven green; preserve #161 external acceptance.

## CHECKPOINT 2026-12-01 | IN_PROGRESS before PR
- `src/features/connectivity/CashierConnectivityBanner.tsx`: unique origin scope identity and old native retry rejection, commit `4ae84898e815423268da8d73e5da3d19045094e6`.
- `__tests__/CashierConnectivityBanner.test.tsx`: 2 light/dark A-B-A regression cases with current retry allowed, commit `61048f4b514c2b1fd5964bfc1b08bab10d70a159`.
- UX note `docs/design/POS_UX_056_REACHABILITY_RETRY_EPOCH.md` commit `5006131ed7607ad0dfcfb0e76c1435ba239e37cb`; append-only `PROJECT_STATUS.md` commit `3ccb99efd74f52bf42c1d1924aa90df3366575ee` to avoid overlapping concurrent #318 status edits.
- Local TS/ESLint/Jest NOT RUN; no CI PASS claimed. Parent LEG-139 #161 OPEN for staging/device acceptance.
- NEXT: open independent PR and compare both exact-head workflows; avoid merging based on cancelled runs or other branch, reconcile main if #318 merges first; no device/finance enablement.
