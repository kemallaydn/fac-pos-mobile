#!/usr/bin/env bash
# POS-MOB-048: compile the existing CLI project; never use release signing keys.
set -euo pipefail
project_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$project_root"
: "${ANDROID_HOME:?Android SDK must be configured}"
: "${POS_ANDROID_ARTIFACT_DIR:?Set a disposable Android artifact directory}"
case "$POS_ANDROID_ARTIFACT_DIR" in
  /*) ;;
  *) echo 'Artifact directory must be absolute' >&2; exit 1 ;;
esac
test -f android/gradle/wrapper/gradle-wrapper.jar
test -f node_modules/react-native/package.json
test ! -e android/app/debug.keystore || {
  echo 'Refusing to use an existing debug keystore in CI' >&2
  exit 1
}
node -e 'if (Number(process.versions.node.split(".")[0]) !== 24) throw new Error("Node 24 required")'
java -version

# The official template references this path, but the repository intentionally
# ignores all keystores. Generate a new, disposable debug identity for this run.
trap 'rm -f -- "$project_root/android/app/debug.keystore"' EXIT
keytool -genkeypair -noprompt -storetype PKCS12 \
  -keystore android/app/debug.keystore -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 30 \
  -dname 'CN=FAC POS CI Debug,OU=CI,O=FAC POS,C=TR'

(
  cd android
  # The self-hosted Mac can lose a Gradle/Maven connection indefinitely. Keep
  # native compilation mandatory but terminate a stuck descendant group before
  # GitHub's 45-minute job limit and preserve Gradle's exit code.
  python3 - <<'PY'
import os
import signal
import subprocess
import sys

command = [
    './gradlew', '--no-daemon', '--console=plain', '--stacktrace',
    '--max-workers=2', ':app:assembleDebug', ':app:lintDebug',
    '-PreactNativeArchitectures=arm64-v8a,x86_64',
    '-PfacPosHoldReviewSubmission=false',
    '-PfacPosCategoryReviewSubmission=false',
]
process = subprocess.Popen(command, start_new_session=True)

def forward_signal(signum):
    try:
        os.killpg(process.pid, signum)
    except ProcessLookupError:
        pass

def on_cancel(signum, _frame):
    forward_signal(signum)
    raise SystemExit(128 + signum)

signal.signal(signal.SIGINT, on_cancel)
signal.signal(signal.SIGTERM, on_cancel)
try:
    status = process.wait(timeout=30 * 60)
except subprocess.TimeoutExpired:
    print('::error::Android native compile/lint exceeded 30 minutes; failing closed', file=sys.stderr, flush=True)
    forward_signal(signal.SIGTERM)
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        forward_signal(signal.SIGKILL)
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            print('::error::Gradle process group did not exit after SIGKILL', file=sys.stderr, flush=True)
    raise SystemExit(124)
raise SystemExit(status)
PY
)

apk_path=android/app/build/outputs/apk/debug/app-debug.apk
test -s "$apk_path"
build_tools="$(node scripts/android-ci-pins.mjs | sed -n 's/^build_tools=//p')"
"$ANDROID_HOME/build-tools/$build_tools/apksigner" verify --verbose "$apk_path"
python3 - "$apk_path" <<'PY'
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as apk:
    entries = set(apk.namelist())
    assert 'AndroidManifest.xml' in entries, 'APK manifest missing'
    assert 'classes.dex' in entries, 'Native application bytecode missing'
    for abi in ('arm64-v8a', 'x86_64'):
        assert any(path.startswith(f'lib/{abi}/') and path.endswith('.so') for path in entries), f'{abi} libraries missing'
PY

mkdir -p "$POS_ANDROID_ARTIFACT_DIR"
cp "$apk_path" "$POS_ANDROID_ARTIFACT_DIR/fac-pos-mobile-debug.apk"
python3 - "$POS_ANDROID_ARTIFACT_DIR" <<'PY'
import hashlib
import sys
from pathlib import Path
directory = Path(sys.argv[1])
apk = directory / 'fac-pos-mobile-debug.apk'
digest = hashlib.sha256()
with apk.open('rb') as stream:
    for block in iter(lambda: stream.read(1024 * 1024), b''):
        digest.update(block)
(directory / 'fac-pos-mobile-debug.apk.sha256').write_text(f'{digest.hexdigest()}  {apk.name}\n')
PY
git rev-parse HEAD > "$POS_ANDROID_ARTIFACT_DIR/source-commit.txt"
echo "Verified APK source commit: $(cat "$POS_ANDROID_ARTIFACT_DIR/source-commit.txt")"
echo "Verified APK SHA-256: $(cat "$POS_ANDROID_ARTIFACT_DIR/fac-pos-mobile-debug.apk.sha256")"
cat > "$POS_ANDROID_ARTIFACT_DIR/README.txt" <<'TEXT'
FAC POS Android debug build (arm64-v8a and x86_64)

This verifies native compilation, Android lint and APK packaging/signature.
It is a developer debug APK and uses Metro (npm start) for JavaScript.
Start Metro from the exact revision in source-commit.txt to match native bridges.
It has a fresh temporary signing identity for this CI run, not a release key.
Do not uninstall a device app containing unresolved recovery records just to
replace a debug signature; use a separate emulator/test installation instead.
No emulator/device execution, POS SDK, payment or fiscal certification is implied.
TEXT
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  cat >> "$GITHUB_STEP_SUMMARY" <<'TEXT'
### Android debug build

- Native modules compiled; Android lint and APK signature/package checks passed.
- APK includes arm64-v8a and x86_64 libraries. Artifact includes SHA-256 and source commit.
- Developer debug build requires Metro. Device, process-kill and POS/payment tests remain separate.
TEXT
fi
