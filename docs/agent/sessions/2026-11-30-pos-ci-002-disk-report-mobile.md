# POS-CI-002 | Read-only self-hosted macOS runner disk diagnosis

## STARTED | 2026-11-30
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/302, triggered by #301 JS CI failure.
- Branch: `ci/pos-ci-002-readonly-runner-disk-report` from verified main `23c29bc970f9d661160d27aba31bdae5a2d5a4d2`; other PR #301 OPEN, not mergeable by policy because JS failed. Backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5` and no open PR.
- PR #301 exact head `944ff0264e0bb76a6f224d6ae6b1ce902824f5a0`: Source Contracts #46461429963 SUCCESS; JS #46461429930 FAILURE at free disk step. Runner measured 457,476 KiB free, bounded npm cache cleanup only raised it to 661,476 KiB. Required 4 GiB.
- Bounded objective: expose read-only size summaries of a fixed allowlist of runner caches under validated HOME and RUNNER_WORKSPACE. Never list files or print cache path contents; never delete other projects, alter 4 GiB threshold, weaken TLS, install dependencies or enable payment/device/financial capabilities.
- Local TypeScript, ESLint, Jest, Android, physical scanner, TalkBack, provider/staging NOT RUN. Runner diagnostic source tests required. Merging into main requires exact current head both CI SUCCESS under existing policy.

## NEXT
1. Add read-only usage reporter and mocked non-mutating boundary tests, wire into JS preflight.
2. Open bounded PR, inspect printed measurements, report operator-safe maintenance targets.
3. Keep #301 pending until its own exact-head JS and Source Contracts succeed.

## IN_PROGRESS checkpoint
- Read-only reporter: `scripts/ci-runner-disk-report.sh` commit `151f07424c34910b5bc34fbfe12f400acef54dd6`.
- Mock boundary test: `scripts/test-ci-runner-disk-report.sh` commit `ecd13434996656ef215c0821c41747db76da9528`.
- Workflow report before strict preflight: commit `19a39518f83d694956d515aaf5dd0b1784ed9423`.
- PROJECT_STATUS update commit `f03afab52d609d0581bf6162a6bdcbbb3eb5a8ce`.
- Local Mac runner shell tests NOT RUN; GitHub PR validation pending. Diagnostic itself never frees disk or declares #301 source gate PASS.
