#!/usr/bin/env bash
# POS-CI-001: use mocked df/npm to avoid touching actual host cache.
set -euo pipefail
scratch="$(mktemp -d -t pos-ci-disk-test)"
trap 'rm -rf -- "$scratch"' EXIT
mkdir -p "$scratch/bin" "$scratch/home/.npm/_cacache"
printf 'disposable\n' > "$scratch/home/.npm/_cacache/test.bin"

cat > "$scratch/bin/df" <<'MOCK_DF'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == '-Pk' ]] || exit 90
free="$MOCK_BEFORE_KB"
if [[ -s "$MOCK_ACTION_LOG" ]]; then free="$MOCK_AFTER_KB"; fi
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n'
printf '/mock 99999999 1 %s 1%% /\n' "$free"
MOCK_DF
cat > "$scratch/bin/npm" <<'MOCK_NPM'
#!/usr/bin/env bash
set -euo pipefail
case "$1/$2/$3" in
  config/get/cache) printf '%s\n' "$MOCK_CACHE_PATH" ;;
  cache/clean/--force) printf 'cache-clean\n' >> "$MOCK_ACTION_LOG" ;;
  *) echo 'Unexpected mock npm call' >&2; exit 91 ;;
esac
MOCK_NPM
chmod +x "$scratch/bin/df" "$scratch/bin/npm"

check_case() {
  local label="$1" before="$2" after="$3" cache="$4" expected_status="$5" expected_cleanup="$6"
  local status=0 cleanup=0
  : > "$scratch/actions"
  HOME="$scratch/home" PATH="$scratch/bin:$PATH" \
    MOCK_BEFORE_KB="$before" MOCK_AFTER_KB="$after" \
    MOCK_CACHE_PATH="$cache" MOCK_ACTION_LOG="$scratch/actions" \
    bash scripts/ci-js-disk-preflight.sh > "$scratch/output" 2>&1 || status=$?
  [[ -s "$scratch/actions" ]] && cleanup=1
  if [[ "$expected_status" == 'pass' && "$status" -ne 0 ]] ||
     [[ "$expected_status" == 'fail' && "$status" -eq 0 ]] ||
     [[ "$cleanup" -ne "$expected_cleanup" ]]; then
    echo "DISK_TEST_FAIL: $label status=$status cleanup=$cleanup" >&2
    cat "$scratch/output" >&2
    exit 1
  fi
  echo "DISK_TEST_PASS: $label"
}
check_case 'exact 4 GiB stays green without cleanup' 4194304 4194304 "$scratch/home/.npm" pass 0
check_case 'low disk cleans only verified default cache' 4000000 5100000 "$scratch/home/.npm" pass 1
check_case 'custom cache is never touched' 4000000 5100000 "$scratch/custom" fail 0
check_case 'cleanup cannot bypass 4 GiB threshold' 4000000 4100000 "$scratch/home/.npm" fail 1
echo 'POS-CI-001 fake disk/cache tests: 4/4 PASS'
