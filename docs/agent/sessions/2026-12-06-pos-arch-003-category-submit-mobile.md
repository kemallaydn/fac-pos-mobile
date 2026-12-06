# FAC POS Mobile agent session | explicit UNVERIFIED category proposal submit

- Started 2026-12-06 UTC. State: STARTED. Agent: ChatGPT GitHub connector, no local checkout/dirty-state access.
- Repo `kemallaydn/fac-pos-mobile`, branch `feat/pos-arch-003-category-unverified-submission-mobile-20261206`, exact mobile main `9f7ddbc8181a0b2297a6cb2a0b4bc344e8a5bc04`.
- Backend dependency: [#240](https://github.com/kemallaydn/fac-pos-backend/pull/240) OPEN; latest backend main `4b6179ee9d4210f9f89424c2ba195c46bf696b51`.
- Epic: mobile #327; backend #178. Prior category preview merged mobile #347, backend #239, exact PR-head CI SUCCESS.
- Objective: manager/owner explicit category proposal creation, strict request/response fields, fully unapproved and manually-triggered, fail closed on timeout/ambiguous result, stale session and in-flight safety. No product assignment UI in this slice.
- Out of scope: approved taxonomy, cashier routing, sales, price, VAT, stock, fiscal/payment, ERP or enabling default-OFF server feature flag.
- Tests: local TS, ESLint, Jest, Android and staging NOT RUN at start. Need exact-head mobile JavaScript and Source Contracts SUCCESS, backend #240 merge before mobile can merge.
- Next: implement narrow API and form with tests, record checkpoint and PR, then inspect all CI.
