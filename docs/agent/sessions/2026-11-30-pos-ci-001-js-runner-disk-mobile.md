# POS-CI-001 | Mac JS runner disk preflight

## START (2026-11-30T12:32:52.779Z)
- Agent: ChatGPT GPT-6 via connected GitHub tools, mobile repository `kemallaydn/fac-pos-mobile`; branch `fix/pos-ci-001-js-runner-cache-preflight` from exact main `7b1dd87a4590b9f496cffcfab29d4d79dce8b86d`.
- Partner backend main verified `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Open PRs mobile 0; backend 0 was last checked in prior same-day session, NOT RECHECKED here. No local checkout access; local uncommitted work NOT CHECKED.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/287. Resumed from merged #284/#286. Latest main source-contract run `46419125261` SUCCESS; main JavaScript run `46419125357` attempt 1+2 FAIL at 4GiB disk preflight before TS/ESLint/Jest. Prior #286 HEAD had Jest 495/495 PASS. No claim of green main JS.
- Goal: diagnose and narrowly address runner disk pressure without lowering 4 GiB preflight, deleting unrelated project data, weakening TLS or affecting money/devices.
- Planned: `.github/workflows/pos-mobile-javascript-verify.yml`, `scripts/ci-js-disk-preflight.sh` and isolated shell tests, `PROJECT_STATUS.md`, this session.
- Local tests NOT RUN at START. Android native, physical POS/scanner/TalkBack/200% font/staging/provider NOT RUN.
- NEXT: commit safe preflight + fake-command shell tests; use exact PR-head CI to confirm/reject cleanup; merge only if both required workflows green.

## CHECKPOINT (2026-11-30T12:34:00.376Z) | IN_PROGRESS
- Created `scripts/ci-js-disk-preflight.sh` (`f837f206e07a2d73dc82ecc1b18b4a8c06ac9077`): bounded default npm cache cleanup conditional on strict initial <4GiB; verify cache path + non-symlink; remeasure and fail if below original threshold.
- Added isolated fake df/npm four-case tests (`c18c2587ca836cb2b59be7cc90575c4562a0dc69`), wired into JS preflight (commit `521db672959bf8f27902ff56134854689a0d8892`). Status docs commit `5b15279480e57eff13faf3b5622ecbff8faa89ad`.
- No native/backend/finance/payment/SDK or physical device changes. Real runner cleanup not claimed until exact PR-head logs. Local tests NOT RUN; CI pending.
- NEXT: open PR and inspect exact-head CI; if cleanup insufficient, capture available/cached KiB, stop without merge; do not wipe unrelated data.
