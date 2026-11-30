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

## CHECKPOINT (2026-11-30T12:24:32.486Z) | IN_PROGRESS

- Source commit `762b15f2b97efc218389d401b26cab6d9b23bc3b`: new `RestoreIntent` and synchronous `restoreIntentRef` gate, reset on scope/lines/adoption/delete/save, same one-tap empty basket API path.
- Jest commit `784c45ed129933fc169653e0a9db4e01109616a5`: light/dark same-basket reopened, repeated first handler, changed-to-empty old confirmation and new-current success.
- Status documentation commit `355dedccc44c9a6fdea2c9528523dd1ecf4f64c4`. Local Jest/TS/ESLint NOT RUN, exact PR HEAD CI not yet available. Backend/PSP/payment/native untouched; physical device/staging NOT RUN.
- NEXT: open PR for issue #285; verify exact-head CI, repair failures, merge only once both required workflows finish SUCCESS.
