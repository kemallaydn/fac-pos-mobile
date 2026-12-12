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
    :app:assembleDebug :app:assembleDebugAndroidTest -PreactNativeArchitectures="$POS_INSTRUMENTATION_ABI" \
    -PfacPosHoldReviewSubmission=false -PfacPosCategoryReviewSubmission=false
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
  local class_name="$1" log_file="$2" expected_passes="$3"
  shift 3
  test "$expected_passes" -gt 0
  test "$#" -eq "$expected_passes"
  pos_adb shell am instrument -w -r -e class "$class_name" -e posProcessDeath true "$runner" > "$log_file" 2>&1
  cat "$log_file"
  python3 - "$log_file" "$expected_passes" <<'PY'
import re
import sys
from pathlib import Path
log = Path(sys.argv[1]).read_text()
def require(condition, message):
    if not condition:
        sys.exit(message)

require(len(re.findall(r'^INSTRUMENTATION_CODE: -1[ \t]*$', log, re.M)) == 1,
        'Instrumentation did not finish successfully')
passed = len(re.findall(r'^INSTRUMENTATION_STATUS_CODE: 0[ \t]*$', log, re.M))
require(passed > 0, 'No passing test result')
require(not re.search(r'^INSTRUMENTATION_STATUS_CODE: -(?:1|2)[ \t]*$', log, re.M),
        'An instrumented test failed')
require(not re.search(r'^INSTRUMENTATION_STATUS_CODE: -(?:3|4)[ \t]*$', log, re.M),
        'Skipped or assumption-failed test')
require('INSTRUMENTATION_FAILED' not in log and 'shortMsg=' not in log, 'Instrumentation failed')
require(passed == int(sys.argv[2]), f'Expected {sys.argv[2]} passing tests, got {passed}')
PY
  python3 scripts/check-android-instrumentation-report.py "$log_file" "$class_name" "$@"
}

run_suite com.facposmobile.recovery.RecoveryJournalInstrumentedTest "$report_dir/journals.txt" 6 \
  holdRequestSurvivesReopenAndWrongObservationCannotClearIt \
  separateNativeInstancesCannotPrepareTwoRequestsInOneScope \
  saleUnknownStateSurvivesReopenAndRejectsResetOrForeignScope \
  v1MigrationPreservesUnboundObligationAndNeverAdoptsIt \
  financialDecisionRecoveryIsScopedAndTerminalObservationIsImmutable \
  corruptHoldDatabaseFailsWithoutDeletingTheOnlyRecoveryFile
run_suite com.facposmobile.recovery.StatusReadOutboxInstrumentedTest "$report_dir/outbox.txt" 2 \
  nativeLeaseSurvivesReopenAndOnlyExactObservationClosesIt \
  lostLeasesBackOffAndStopAfterFiveStatusReadAttempts
run_suite com.facposmobile.recovery.CategoryReviewJournalInstrumentedTest "$report_dir/category-review.txt" 3 \
  reopenPreservesNativeRequestAndWrongScopeCannotObserve \
  invalidOriginVersionIdentityAndDecisionDoNotPrepare \
  exactActorMerchantOriginAndRequestAreRequiredForObservation
run_suite com.facposmobile.recovery.CategoryReviewJournalConcurrencyInstrumentedTest "$report_dir/category-review-concurrency.txt" 3 \
  simultaneousSameScopeCannotCreateTwoRequests \
  simultaneousDifferentStoreAndCategoryStillHaveOnePendingPerActorMerchant \
  differentActorsKeepSeparateLocalObligations

# This invocation must die AFTER its readiness marker. A normal exit, an earlier
# crash or a failed assertion does not count as successful durability testing.
writer_exit=0
pos_adb shell am instrument -w -r \
  -e class com.facposmobile.recovery.RecoveryProcessDeathWriterTest \
  -e posProcessDeath true "$runner" > "$report_dir/process-writer.txt" 2>&1 || writer_exit=$?
cat "$report_dir/process-writer.txt"
python3 - "$report_dir/process-writer.txt" "$writer_exit" <<'PY'
import re
import sys
from pathlib import Path
log = Path(sys.argv[1]).read_text()
ready = list(re.finditer(r'^INSTRUMENTATION_STATUS: stream=POS_PROCESS_DEATH_READY[ \t]*$', log, re.M))
crash = list(re.finditer(r'^INSTRUMENTATION_RESULT: shortMsg=Process crashed\b[^\r\n]*$', log, re.M))
if len(ready) != 1 or len(crash) != 1 or ready[0].end() >= crash[0].start():
    sys.exit('Expected exactly one abrupt process death after the durable readiness marker')
# A raw marker is not a completed instrumentation status. The native writer
# emits it using sendStatus(2, ...). Do not accept a failed/skipped writer or a
# marker whose status was never delivered, even if the process subsequently dies.
if not re.match(r'\n(?:[ \t]*\n)*INSTRUMENTATION_STATUS_CODE: 2[ \t]*$',
                log[ready[0].end():], re.M):
    sys.exit('Writer readiness status was incomplete')
if re.search(r'^INSTRUMENTATION_STATUS_CODE: (?:0|-\d+)[ \t]*$', log, re.M) or re.search(r'^INSTRUMENTATION_FAILED', log, re.M):
    sys.exit('Writer reported completion or a failure before intentional death')
if re.search(r'^INSTRUMENTATION_CODE: -1[ \t]*$', log, re.M):
    sys.exit('Writer exited normally instead of dying')
print('Observed intentional process death after durable preparation')
PY
run_suite com.facposmobile.recovery.RecoveryProcessDeathReaderTest "$report_dir/process-reader.txt" 1 \
  newProcessFindsExactUnresolvedIdentities
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  cat >> "$GITHUB_STEP_SUMMARY" <<'TEXT'
### Android SQLite instrumentation

- All six native recovery journal tests and both status read outbox tests passed.
- All six native category review adapter and concurrency tests passed with both review bridge flags disabled.
- A process was killed without closing its journals; a new process recovered all five exact obligations.
- Only prefixed synthetic test databases were used. No provider, payment or real POS hardware was tested.
TEXT
fi
