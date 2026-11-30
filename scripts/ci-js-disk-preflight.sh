#!/usr/bin/env bash
# POS-CI-001: bounded disk preflight for JavaScript verification.
# Never delete source trees, toolchains, runner workspaces, credentials, keys,
# or financial/provider data; never lower the original free-space threshold.
set -euo pipefail

required_kb=4194304  # Exactly 4 GiB.
disk_free_kb() {
  local measured
  measured="$(df -Pk . | awk 'NR==2 {print $4}')"
  case "$measured" in
    ''|*[!0-9]*)
      echo '::error::Cannot measure runner free disk; refusing npm ci' >&2
      return 1
      ;;
  esac
  printf '%s\n' "$measured"
}

free_kb="$(disk_free_kb)"
echo "::notice::POS mobile JS disk preflight: $free_kb KiB free; $required_kb KiB required"

if (( free_kb < required_kb )); then
  # Only npm's verified DEFAULT download cache is eligible for safe cleanup.
  # Never follow symlinks or use a custom cache path managed by another repo.
  configured_cache="$(npm config get cache)"
  if [[ -n "$HOME" && "$configured_cache" == "$HOME/.npm" &&
        -d "$HOME/.npm" && ! -L "$HOME/.npm" ]]; then
    if [[ -d "$HOME/.npm/_cacache" && ! -L "$HOME/.npm/_cacache" ]]; then
      cache_kb="$(du -sk "$HOME/.npm/_cacache" | awk '{print $1}')"
      echo "::notice::Verified disposable npm download cache: $cache_kb KiB"
      echo '::warning::Below 4 GiB. Cleaning only the verified default npm download cache.'
      if ! npm cache clean --force; then
        # A concurrent npm writer can race directory cleanup (ENOTEMPTY).
        # Never treat this as PASS; remeasure and let the strict gate decide.
        echo '::warning::npm cache cleanup did not complete; rechecking space before any other bounded cleanup.'
      fi
      free_kb="$(disk_free_kb)"
    fi
    # npm cache clean does not remove npm exec's separate transient installs.
    # Only prune this exact default _npx directory if its measured size could
    # close the remaining gap. Never touch symlink/custom directories.
    if (( free_kb < required_kb )) &&
       [[ -d "$HOME/.npm/_npx" && ! -L "$HOME/.npm/_npx" ]]; then
      npx_kb="$(du -sk "$HOME/.npm/_npx" | awk '{print $1}')"
      missing_kb="$((required_kb - free_kb))"
      echo "::notice::Default disposable npx installs: $npx_kb KiB; shortfall $missing_kb KiB"
      if (( npx_kb >= missing_kb )); then
        echo '::warning::Removing only verified default temporary npx installs.'
        rm -rf -- "$HOME/.npm/_npx"
        free_kb="$(disk_free_kb)"
      else
        echo '::warning::Default npx cache is too small; leaving it untouched.'
      fi
    fi
  else
    echo '::warning::No safe default npm cache found; automatic cleanup skipped.'
  fi
  free_kb="$(disk_free_kb)"
  echo "::notice::POS mobile JS disk after bounded cleanup: $free_kb KiB free"
fi

if (( free_kb < required_kb )); then
  echo "::error::At least 4 GiB free disk required for npm ci (available $free_kb KiB). Inspect the runner; do not delete other projects or weaken this gate." >&2
  exit 1
fi
echo '::notice::POS mobile JS disk preflight passed'
