#!/usr/bin/env bash
# POS-MOB-001: generate the native skeleton using the official pinned CLI.
# Does NOT copy any legacy Android/iOS binaries or signing keys.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [[ -e "$ROOT/android" || -e "$ROOT/ios" || -e "$ROOT/package.json" ]]; then
  echo 'Refusing to overwrite an existing React Native project.' >&2
  exit 1
fi
command -v node >/dev/null || { echo 'Node.js 24+ required' >&2; exit 1; }
command -v npm >/dev/null || { echo 'npm required' >&2; exit 1; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if (a < 24 || (a === 24 && b < 3)) process.exit(1)' || {
  echo 'Node.js 24+ required for this bootstrap' >&2; exit 1;
}
# Avoid filling an already constrained self-hosted Mac disk.
FREE_KB="$(df -Pk "$ROOT" | awk 'NR==2 { print $4 }')"
if [[ -z "$FREE_KB" || "$FREE_KB" -lt 4194304 ]]; then
  echo 'At least 4 GiB free disk required to generate the native template.' >&2
  exit 1
fi
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
(
  cd "$TMP_DIR"
  # Explicitly disable BOTH dependency installation and CocoaPods prompts in CI.
  # Limit npm stalls: a failed registry/timeout must fail, not hang the runner.
  npm_config_fetch_retries=0 npm_config_fetch_timeout=20000 npx --yes \
    @react-native-community/cli@20.2.0 init FacPosMobile \
    --version 0.88.1 --pm npm --skip-install --install-pods false --skip-git-init true
)
APP="$TMP_DIR/FacPosMobile"
[[ -f "$APP/package.json" && -d "$APP/android" && -d "$APP/ios" ]] || {
  echo 'Official CLI output is incomplete. No generated files copied.' >&2
  exit 1
}
# Resolve a reproducible lockfile without downloading the full native
# dependency tree (the Android build belongs in a later runner job).
( cd "$APP" && npm_config_fetch_retries=0 npm_config_fetch_timeout=20000 \
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund )
[[ -f "$APP/package-lock.json" ]] || {
  echo 'npm did not generate a package-lock.json' >&2
  exit 1
}
node - "$APP/package.json" <<'NODE'
const fs = require('node:fs');
const manifest = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (manifest.dependencies?.['react-native'] !== '0.88.1') {
  throw new Error('Unexpected generated React Native version');
}
NODE
for item in android ios App.tsx index.js app.json babel.config.js metro.config.js \
  tsconfig.json jest.config.js package.json package-lock.json Gemfile Gemfile.lock .watchmanconfig .eslintrc.js .prettierrc.js react-native.config.js; do
  if [[ -e "$APP/$item" ]]; then cp -R "$APP/$item" "$ROOT/$item"; fi
done
echo 'Official RN CLI 0.88.1 skeleton + lockfile copied. No npm ci, emulator or Android build was run.'
