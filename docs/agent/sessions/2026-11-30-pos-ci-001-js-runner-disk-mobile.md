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

## CHECKPOINT (2026-11-30T12:36:07.128Z) | IN_PROGRESS
- Initial PR #288 head `f2813a868839e9d7f059789e3beb31d818d0a14e` JS run [46419899617](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46419899617) verified fake disk/cache **4/4 PASS**. Real Mac runner free disk: 2697544 KiB before, default disposable npm cache 1345644 KiB, 4053632 KiB after `npm cache clean --force`; **140672 KiB short of 4GiB**, preflight **FAILED as designed**. No TS/ESLint/Jest on that head.
- Bounded follow-up source commit `fb3e7cc54c2b32708382c39edd960131216b269a`: if below threshold after npm cache cleanup, inspect only verified default `$HOME/.npm/_npx` temporary installs (not symlink/custom path); remove only if measured size can cover remaining shortfall; remeasure and fail if still under 4GiB. No Android/Gradle/Xcode/other runner/developer workspace cleanup.
- Tests commit `80d61349ca3d15bad8d0cb4b91ba7cb57366d34e`: extends fake df/npm test to **seven** cases (npx sufficient, symlink refusal, custom cache refusal). These new cases NOT YET RUN on CI; do not claim PASS.
- NEXT: rerun on exact latest PR head, inspect npx cache size, pass/fail, both required workflow outcomes. If not enough disk, preserve failing guard and leave PR open, operator intervention required.

## CHECKPOINT (2026-11-30T12:37:22.038Z) | PAUSED_CI
- On source head `837719d305cc0eaec4b7f6ef76cbad2d0d486a33`, JS [run 46420226365](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46420226365): **7/7** fake boundary tests PASS. Real Mac free disk 4172656 KiB (<4194304 required); default npm cache 33384 KiB; `npm cache clean --force` **FAILED** with `ENOTEMPTY` (directory being modified), exit 190 before npx fallback. JS TypeScript/Jest NOT RUN on this head. No green claim.
- Follow-up commit `68ea392e7fa8a73024ea73176d4320cb30a1731a` allows interrupted npm cleanup only as a **warning** while rechecking actual free space; it DOES NOT bypass the original gate. `57d215a9cabf43bca24632c1b42cd536252fa2c5` adds fake failure regression (8 total scenarios), not yet CI-tested at checkpoint.
- No broad deletion, payment/PSP/Android/SDK change. NEXT: verify both exact-current-head workflows; if free disk stays under 4 GiB after cache/npx, maintain blocked state and record operator-diagnosis requirement.
