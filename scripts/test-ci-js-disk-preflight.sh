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
if [[ "$MOCK_NPX_MODE" == 'present' && ! -d "$HOME/.npm/_npx" ]]; then
  free="$MOCK_AFTER_NPX_KB"
fi
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n'
printf '/mock 99999999 1 %s 1%% /\n' "$free"
MOCK_DF
cat > "$scratch/bin/npm" <<'MOCK_NPM'
#!/usr/bin/env bash
set -euo pipefail
case "$1/$2/$3" in
  config/get/cache) printf '%s\n' "$MOCK_CACHE_PATH" ;;
  cache/clean/--force)
    printf 'cache-clean\n' >> "$MOCK_ACTION_LOG"
    if [[ "$MOCK_FAIL_CLEAN" == 'yes' ]]; then exit 190; fi
    ;;
  *) echo 'Unexpected mock npm call' >&2; exit 91 ;;
esac
MOCK_NPM
chmod +x "$scratch/bin/df" "$scratch/bin/npm"

check_case() {
  local label="$1" before="$2" after="$3" cache="$4" expected_status="$5" expected_cleanup="$6"
  local npx_mode="$7" after_npx="$8" expected_npx_removed="$9" fail_clean="${10}"
  local status=0 cleanup=0 npx_removed=0
  : > "$scratch/actions"
  rm -rf -- "$scratch/home/.npm/_npx"
  case "$npx_mode" in
    present)
      mkdir -p "$scratch/home/.npm/_npx"
      printf 'disposable npx\n' > "$scratch/home/.npm/_npx/test.bin"
      ;;
    symlink)
      mkdir -p "$scratch/other-target"
      ln -s "$scratch/other-target" "$scratch/home/.npm/_npx"
      ;;
    absent) ;;
    *) echo "Invalid test mode $npx_mode" >&2; exit 1 ;;
  esac
  HOME="$scratch/home" PATH="$scratch/bin:$PATH" \
    MOCK_BEFORE_KB="$before" MOCK_AFTER_KB="$after" \
    MOCK_NPX_MODE="$npx_mode" MOCK_AFTER_NPX_KB="$after_npx" \
    MOCK_FAIL_CLEAN="$fail_clean" \
    MOCK_CACHE_PATH="$cache" MOCK_ACTION_LOG="$scratch/actions" \
    bash scripts/ci-js-disk-preflight.sh > "$scratch/output" 2>&1 || status=$?
  [[ -s "$scratch/actions" ]] && cleanup=1
  [[ "$npx_mode" == present && ! -d "$scratch/home/.npm/_npx" ]] && npx_removed=1
  if [[ "$expected_status" == 'pass' && "$status" -ne 0 ]] ||
     [[ "$expected_status" == 'fail' && "$status" -eq 0 ]] ||
     [[ "$cleanup" -ne "$expected_cleanup" ]] ||
     [[ "$npx_removed" -ne "$expected_npx_removed" ]]; then
    echo "DISK_TEST_FAIL: $label status=$status cleanup=$cleanup npx_removed=$npx_removed" >&2
    cat "$scratch/output" >&2
    exit 1
  fi
  echo "DISK_TEST_PASS: $label"
}
check_case 'exact 4 GiB stays green without cleanup' 4194304 4194304 "$scratch/home/.npm" pass 0 absent 4194304 0 no
check_case 'low disk cleans only verified default cache' 4000000 5100000 "$scratch/home/.npm" pass 1 absent 5100000 0 no
check_case 'custom cache is never touched' 4000000 5100000 "$scratch/custom" fail 0 absent 5100000 0 no
check_case 'cleanup cannot bypass 4 GiB threshold' 4000000 4100000 "$scratch/home/.npm" fail 1 absent 4100000 0 no
check_case 'npx temporary installs bridge 1KiB shortfall' 4000000 4194303 "$scratch/home/.npm" pass 1 present 4195000 1 no
check_case 'symlink npx is never removed' 4000000 4194303 "$scratch/home/.npm" fail 1 symlink 4195000 0 no
check_case 'custom npm cache blocks even disposable npx cleanup' 4000000 4194303 "$scratch/custom" fail 0 present 4195000 0 no
check_case 'failed npm cache cleanup still allows npx fallback with strict gate' 4000000 4194303 "$scratch/home/.npm" pass 1 present 4195000 1 yes
echo 'POS-CI-001 fake disk/cache tests: 8/8 PASS'
