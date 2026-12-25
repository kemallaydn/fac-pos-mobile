# Foreground identity gate linter follow-up

- STARTED: integration 29e7b5898b17bc9db3f695340b528bd46e8cfc26. Exact remote Python 85/85 SQLite/source tests passed; full ESLint identified missing inForeground dependency in Kasa focus effect, with 120 known warnings. Stabilize callback per lifecycle epoch and include dependency, preserving current focus behavior and no automatic read.

## END
- Full lint 0 errors/120 inherited warnings. Combined 119/119 Jest suites / 2160 tests, 294/294 Node contracts, 85/85 Python SQLite/source harness, TypeScript/diff-check PASS. No CI/native/device/staging; no main merge.
