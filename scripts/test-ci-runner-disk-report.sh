#!/usr/bin/env bash
# POS-CI-002 source regression: only synthetic inputs; no real runner cleanup.
set -euo pipefail
scratch="$(mktemp -d -t pos-ci-disk-readonly)"
trap 'rm -rf -- "$scratch"' EXIT
mkdir -p "$scratch/bin" "$scratch/home/.npm" "$scratch/home/.gradle/caches"   "$scratch/_work/project"
cat > "$scratch/bin/df" <<'MOCK_DF'
#!/usr/bin/env bash
[[ "$1" == -Pk && "$2" == . ]] || exit 80
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n'
printf '/mock 999 500 499 1%% /\n'
MOCK_DF
cat > "$scratch/bin/du" <<'MOCK_DU'
#!/usr/bin/env bash
[[ "$1" == -sk && "$2" == /* ]] || exit 81
printf '%s\n' "$2" >> "$MOCK_DU_LOG"
printf '120\t%s\n' "$2"
MOCK_DU
chmod +x "$scratch/bin/df" "$scratch/bin/du"
: > "$scratch/du-calls"
HOME="$scratch/home" RUNNER_WORKSPACE="$scratch/_work/project"   PATH="$scratch/bin:$PATH" MOCK_DU_LOG="$scratch/du-calls"   bash scripts/ci-runner-disk-report.sh > "$scratch/output" 2>&1
grep -Fq 'Runner free space: 499 KiB' "$scratch/output"
grep -Fq 'Disk npm-default: 120 KiB' "$scratch/output"
grep -Fq 'Disk gradle-caches: 120 KiB' "$scratch/output"
grep -Fq 'Disk runner-workspace: 120 KiB' "$scratch/output"
grep -Fq 'no files changed' "$scratch/output"
[[ "$(wc -l < "$scratch/du-calls" | tr -d ' ')" == 3 ]]
echo 'DISK_REPORT_TEST_PASS: fixed allowlist reports sizes only'

ln -s "$scratch/home/.gradle/caches" "$scratch/home/Library"
ln -s "$scratch/home/.gradle/caches" "$scratch/home/.npm/symlink"
# A symlink at one of the explicit scan roots must never be passed to du.
mv "$scratch/home/.npm" "$scratch/home/npm-real"
ln -s "$scratch/home/npm-real" "$scratch/home/.npm"
: > "$scratch/du-calls"
HOME="$scratch/home" RUNNER_WORKSPACE=""   PATH="$scratch/bin:$PATH" MOCK_DU_LOG="$scratch/du-calls"   bash scripts/ci-runner-disk-report.sh > "$scratch/output" 2>&1
grep -Fq 'Disk npm-default: absent or symlinked (skipped)' "$scratch/output"
! grep -Fxq "$scratch/home/.npm" "$scratch/du-calls"
echo 'DISK_REPORT_TEST_PASS: symlinked cache root skipped'

: > "$scratch/du-calls"
HOME=/ RUNNER_WORKSPACE=/unsafe/path   PATH="$scratch/bin:$PATH" MOCK_DU_LOG="$scratch/du-calls"   bash scripts/ci-runner-disk-report.sh > "$scratch/output" 2>&1
grep -Fq 'HOME is not a verified absolute home folder' "$scratch/output"
[[ ! -s "$scratch/du-calls" ]]
echo 'DISK_REPORT_TEST_PASS: unsafe HOME and workspace never scanned'
