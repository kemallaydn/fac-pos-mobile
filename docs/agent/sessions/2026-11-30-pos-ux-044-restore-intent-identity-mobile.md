# POS-UX-044 | Unique restore confirmation for current basket

## START (2026-11-30T12:23:25.721Z)
- Agent: ChatGPT GPT-6 GitHub connector; mobile repo `kemallaydn/fac-pos-mobile`.
- State: STARTED, working branch `fix/pos-ux-044-restore-intent-identity` from main `8dc41fd75dd155a80d3a66d5b9877d3c83421cac`. Verified backend main at start `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`, 0 open backend PR.
- Issue https://github.com/kemallaydn/fac-pos-mobile/issues/285; follows POS-UX-043 merged PR #284. Open mobile PRs: 0 immediately after merge. Mobile main push CI JS SUCCESS, contracts IN_PROGRESS when issue started.
- Existing issue-specific source: IdentityDraftPanel restore() currently uses boolean confirmOverwrite + restoreFingerprint based solely on serialized basket content, with no unique confirmation object. An old native second-tap callback can potentially consume a newer same-fingerprint prompt. Existing auth scope guard covers stale JWT/URL but not new same-scope intents.
- Objective: bind confirmation to exact current, unique intent without changing current API/two-tap/empty-basket behavior. No backend, money, PSP, native SDK, price, stock or tax changes.
- Planned: `src/features/catalog/IdentityDraftPanel.tsx`, `__tests__/IdentityDraftPanel.test.tsx`, `PROJECT_STATUS.md`, this record.
- Local checkout/uncommitted work not available via GitHub connector. Local Jest/TypeScript/ESLint, actual Android/scanner/TalkBack/200% font/staging/provider NOT RUN at START.
- NEXT: implement unique restore intent, regression tests, status and session update; open PR; verify exact-head CI before squash merge.
