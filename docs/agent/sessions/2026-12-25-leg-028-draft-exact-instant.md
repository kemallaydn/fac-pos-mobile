# LEG-028 #92 — exact draft snapshot timestamp

- STARTED: integration 09be7469b24550fe9bae1bf6c5cec00f46f25ece. Existing history decoder requires strict ISO date; shared draft snapshot decoder only Date.parse, so impossible/normalized dates may be accepted. Use existing strict ISO instant validator for create/update acknowledgement, by-id/recent GET. Coordinated with backend stored draft readback guard. No new schema/endpoint/payment or quantity rules.
- Tests rejected impossible date/24h/date-only and valid UTC/fraction/offset across all paths, no retry.

## END
- 9/9 focused Node tests (including all four paths over five malformed and three valid instants), combined 119/119 Jest suites / 2156 tests, 294/294 source contracts, TypeScript/diff-check PASS. No retry or financial action, no main merge, external acceptance pending.
