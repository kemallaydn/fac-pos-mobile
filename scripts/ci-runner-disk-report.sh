#!/usr/bin/env bash
# POS-CI-002: Read-only, size-only diagnostics for self-hosted macOS runners.
# No cache/path contents, filenames, credentials, network, or deletion.
set -euo pipefail

echo '::notice::POS runner disk usage report (KiB; read-only)'
available="$(df -Pk . | awk 'NR==2 {print $4}')" || available=""
case "$available" in
  ''|*[!0-9]*) echo '::warning::Disk free space could not be measured.' ;;
  *) echo "::notice::Runner free space: $available KiB" ;;
esac

measure() {
  local label="$1" location="$2" kb
  # Refuse symlinked roots: never follow arbitrary redirected paths.
  if [[ ! -d "$location" || -L "$location" ]]; then
    echo "::notice::Disk $label: absent or symlinked (skipped)"
    return
  fi
  # Large Xcode/Docker directory trees can stall the runner for minutes.
  # Python's bounded subprocess cancels only its read-only du child on timeout.
  if ! kb="$(python3 - "$location" <<'PY'
import subprocess
import sys
try:
    run = subprocess.run(
        ["du", "-sk", sys.argv[1]],
        check=True, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        text=True, timeout=6,
    )
    print(run.stdout.split(maxsplit=1)[0])
except (OSError, subprocess.SubprocessError, ValueError, IndexError):
    sys.exit(1)
PY
)"; then
    echo "::warning::Disk $label: unavailable or timed out (skipped)"
    return
  fi
  case "$kb" in
    ''|*[!0-9]*) echo "::warning::Disk $label: invalid size (skipped)" ;;
    *) echo "::notice::Disk $label: $kb KiB" ;;
  esac
}

# HOME must not be empty/root or relative; avoid roaming to an arbitrary tree.
if [[ -n "${HOME:-}" && "$HOME" == /* && "$HOME" != "/" &&
      -d "$HOME" && ! -L "$HOME" ]]; then
  measure npm-default "$HOME/.npm"
  measure gradle-caches "$HOME/.gradle/caches"
  measure gradle-wrapper "$HOME/.gradle/wrapper"
  measure user-caches "$HOME/Library/Caches"
  measure xcode-derived-data "$HOME/Library/Developer/Xcode/DerivedData"
  measure xcode-archives "$HOME/Library/Developer/Xcode/Archives"
  measure android-avds "$HOME/.android/avd"
  measure android-sdk "$HOME/Library/Android/sdk"
  measure docker-user-data "$HOME/Library/Containers/com.docker.docker"
else
  echo '::warning::HOME is not a verified absolute home folder; no home directories scanned.'
fi

# Only report the runner workspace if its known self-hosted layout is present.
if [[ -n "${RUNNER_WORKSPACE:-}" && "$RUNNER_WORKSPACE" == */_work/* &&
      "$RUNNER_WORKSPACE" == /* ]]; then
  measure runner-workspace "$RUNNER_WORKSPACE"
else
  echo '::notice::Runner workspace not in expected layout (skipped)'
fi
echo '::notice::POS runner disk report complete; no files changed'
