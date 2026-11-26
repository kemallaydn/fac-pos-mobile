#!/usr/bin/env bash
# POS-MOB-053: emulator-only Android SQLite and real process-death verification.
set -euo pipefail
project_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$project_root"
if [ "${1:-}" = '--build' ]; then
: "${POS_INSTRUMENTATION_ABI:?Choose the emulator ABI explicitly}"
case "$POS_INSTRUMENTATION_ABI" in
  arm64-v8a|x86_64) ;;
  *) echo 'Unsupported emulator ABI' >&2; exit 1 ;;
esac
test ! -e android/app/debug.keystore || { echo 'Existing signing key refused' >&2; exit 1; }
trap 'rm -f -- "$project_root/android/app/debug.keystore"' EXIT
keytool -genkeypair -noprompt -storetype PKCS12 \
  -keystore android/app/debug.keystore -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 30 \
  -dname 'CN=FAC POS CI Instrumentation,OU=CI,O=FAC POS,C=TR'
(
  cd android
  ./gradlew --no-daemon --console=plain --stacktrace --max-workers=2 \
    :app:assembleDebug :app:assembleDebugAndroidTest -PreactNativeArchitectures="$POS_INSTRUMENTATION_ABI"
)
exit 0
fi
test "${1:-}" = '--run' || { echo 'Use --build or --run' >&2; exit 1; }
: "${POS_EMULATOR_SERIAL:?Run through ci-android-emulator.py}"
: "${POS_EMULATOR_AVD:?Expected run-owned AVD name is required}"
serial="$POS_EMULATOR_SERIAL"
[[ "$serial" =~ ^emulator-[0-9]+$ ]] || { echo 'Invalid emulator port' >&2; exit 1; }
[[ "$POS_EMULATOR_AVD" =~ ^fac_pos_recovery_[a-f0-9]{32}$ ]] || { echo 'Invalid run-owned AVD name' >&2; exit 1; }
pos_adb() { adb -s "$serial" "$@"; }
test "$(pos_adb get-serialno)" = "$serial"
test "$(pos_adb shell getprop ro.kernel.qemu | tr -d '\r')" = '1'
test "$(pos_adb emu avd name | tr -d '\r' | sed -n '1p')" = "$POS_EMULATOR_AVD" || {
  echo 'Refusing to install on an emulator not created for this run' >&2
  exit 1
}

pos_adb install -r android/app/build/outputs/apk/debug/app-debug.apk
pos_adb install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
report_dir=android/app/build/reports/pos-instrumentation
mkdir -p "$report_dir"
runner=com.facposmobile.test/androidx.test.runner.AndroidJUnitRunner
run_suite() {
  local class_name="$1" log_file="$2"
  pos_adb shell am instrument -w -r -e class "$class_name" -e posProcessDeath true "$runner" > "$log_file" 2>&1
  cat "$log_file"
  python3 - "$log_file" <<'PY'
import re
import sys
from pathlib import Path
log = Path(sys.argv[1]).read_text()
assert 'INSTRUMENTATION_CODE: -1' in log, 'Instrumentation did not finish successfully'
assert 'INSTRUMENTATION_STATUS_CODE: 0' in log, 'No passing test result'
assert not re.search(r'INSTRUMENTATION_STATUS_CODE: -(?:1|2)\b', log), 'An instrumented test failed'
assert 'INSTRUMENTATION_FAILED' not in log and 'shortMsg=' not in log, 'Instrumentation failed'
PY
}

run_suite com.facposmobile.recovery.RecoveryJournalInstrumentedTest "$report_dir/journals.txt"
run_suite com.facposmobile.recovery.StatusReadOutboxInstrumentedTest "$report_dir/outbox.txt"

# This invocation must die AFTER its readiness marker. A normal exit, an earlier
# crash or a failed assertion does not count as successful durability testing.
writer_exit=0
pos_adb shell am instrument -w -r \
  -e class com.facposmobile.recovery.RecoveryProcessDeathWriterTest \
  -e posProcessDeath true "$runner" > "$report_dir/process-writer.txt" 2>&1 || writer_exit=$?
cat "$report_dir/process-writer.txt"
python3 - "$report_dir/process-writer.txt" "$writer_exit" <<'PY'
import sys
from pathlib import Path
log = Path(sys.argv[1]).read_text()
assert 'POS_PROCESS_DEATH_READY' in log, 'Writer never committed all expected records'
assert 'Process crashed' in log, 'Expected abrupt process death was not observed'
assert 'INSTRUMENTATION_CODE: -1' not in log, 'Writer exited normally instead of dying'
print('Observed intentional process death after durable preparation')
PY
run_suite com.facposmobile.recovery.RecoveryProcessDeathReaderTest "$report_dir/process-reader.txt"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  cat >> "$GITHUB_STEP_SUMMARY" <<'TEXT'
### Android SQLite instrumentation

- Native journal schema, scope, CAS, concurrency, corruption and V1 migration tests passed.
- A process was killed without closing its journals; a new process recovered all four exact obligations.
- Only prefixed synthetic test databases were used. No provider, payment or real POS hardware was tested.
TEXT
fi
