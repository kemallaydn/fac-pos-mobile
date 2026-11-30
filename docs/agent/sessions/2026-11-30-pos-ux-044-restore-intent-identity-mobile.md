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

## PAUSE (2026-11-30T12:26:30.853Z) | BLOCKED_EXTERNAL

- PR [#286](https://github.com/kemallaydn/fac-pos-mobile/pull/286) remains OPEN and NOT MERGED, issue [#285](https://github.com/kemallaydn/fac-pos-mobile/issues/285) remains OPEN. Last code/docs checkpoint HEAD `6bf7e86bcdd357fcc4f1f83403513ec4576bc387`.
- Exact-head [source contracts #46418363498](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46418363498): **SUCCESS**.
- Exact-head [JavaScript baseline run #46418363473](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46418363473): first attempt failure and retry attempt 2 failure at `Verify free disk and npm lockfile` with `At least 4 GiB free disk required for npm ci` on self-hosted Mac runner. TypeScript/ESLint/Jest/HTTP NOT RUN on this head. Never claim complete source test proof from source contracts alone.
- Development implementation: unique restore-intent ref and light/dark regression tests, no backend/PSP/payment/native SDK, no price/stock/tax. No real Android/scanner/TalkBack/200% font/staging/provider tests.
- Operator-dependent blocker: inspect disk space on the self-hosted `fac-pos-mobile` runner; safely free >=4 GiB while preserving other projects, credentials and runner data. Do NOT lower CI disk threshold or blindly delete runner installations.
- NEXT 1: Resolve runner free-space preflight. NEXT 2: rerun exact-current-HEAD JavaScript/TypeScript/ESLint/Jest and source contracts. NEXT 3: only with both SUCCESS and mergeability, squash merge with expected SHA and verify new main CI.
