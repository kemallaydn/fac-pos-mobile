# LEG-095 #129 — report date selection

- STARTED: integration d491e53a6cec865deac784de89bd1fa0f1b8ce3a. Add explicit today/yesterday report-date shortcuts calculated at action time in Istanbul (+03:00), preserve manual date and require intentional read. Retire pending/read-result state on actual date change and reject obsolete callbacks. Existing authorized read-only report remains distinct from certified device X output. No provider, native SDK/device, CI, deployment or money-write changes.

## END
- 9/9 focused, full 120 suites / 2176 Jest, 298 Node, 85 Python source/SQLite, TypeScript and diff check passed; lint 0 errors, 120 inherited warnings. Updated exact no-close action whitelist for two local date choices, not any fiscal action. Native device/SDK/emulator and actual X device report unverified; no CI, deployment or issue closure.
