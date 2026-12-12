"""Exercise the actual shell runner using only a temporary fake adb executable."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "com.facposmobile.recovery."
AVD = "fac_pos_recovery_" + "a" * 32
SUITES = [
    "RecoveryJournalInstrumentedTest", "StatusReadOutboxInstrumentedTest",
    "CategoryReviewJournalInstrumentedTest", "CategoryReviewJournalConcurrencyInstrumentedTest",
    "RecoveryProcessDeathWriterTest", "RecoveryProcessDeathReaderTest",
]
MOCK_ADB = r'''#!/usr/bin/env bash
set -euo pipefail
printf '%s\t' "$@" >> "$MOCK_ADB_TRACE"
printf '\n' >> "$MOCK_ADB_TRACE"
test "$1" = -s && test "$2" = emulator-5554 || exit 1
shift 2
scenario="$MOCK_ADB_SCENARIO"
case "$*" in
  get-serialno) echo emulator-5554 ;;
  'shell getprop ro.kernel.qemu')
    if [ "$scenario" = physical ]; then echo 0; else echo 1; fi ;;
  'emu avd name')
    if [ "$scenario" = wrong-avd ]; then echo different-avd; else echo "$POS_EMULATOR_AVD"; fi
    echo OK ;;
  'install -r '*) echo Success ;;
  'shell am instrument '*)
    cls=""
    while [ "$#" -gt 0 ]; do
      if [ "$1" = class ]; then cls="$2"; break; fi
      shift
    done
    test -n "$cls"
    short="${cls##*.}"
    if [ "$short" = RecoveryProcessDeathWriterTest ]; then
      case "$scenario" in
        writer-crash-before-ready)
          echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed'
          echo 'INSTRUMENTATION_STATUS: stream=POS_PROCESS_DEATH_READY' ;;
        writer-failed-before-ready)
          echo 'INSTRUMENTATION_STATUS_CODE: -2'
          echo 'INSTRUMENTATION_STATUS: stream=POS_PROCESS_DEATH_READY'
          echo 'INSTRUMENTATION_STATUS_CODE: 2'
          echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed' ;;
        writer-unpaired-marker)
          echo 'INSTRUMENTATION_STATUS: stream=POS_PROCESS_DEATH_READY'
          echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed' ;;
        writer-no-marker) echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed' ;;
        writer-normal-exit)
          echo 'INSTRUMENTATION_STATUS: stream=POS_PROCESS_DEATH_READY'
          echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed'
          echo 'INSTRUMENTATION_CODE: -1'
          exit 0 ;;
        *)
          echo 'INSTRUMENTATION_STATUS: stream=POS_PROCESS_DEATH_READY'
          echo 'INSTRUMENTATION_STATUS_CODE: 2'
          echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed' ;;
      esac
      exit 1
    fi
    case "$short" in
      RecoveryJournalInstrumentedTest)
        methods=(holdRequestSurvivesReopenAndWrongObservationCannotClearIt separateNativeInstancesCannotPrepareTwoRequestsInOneScope saleUnknownStateSurvivesReopenAndRejectsResetOrForeignScope v1MigrationPreservesUnboundObligationAndNeverAdoptsIt financialDecisionRecoveryIsScopedAndTerminalObservationIsImmutable corruptHoldDatabaseFailsWithoutDeletingTheOnlyRecoveryFile)
        if [ "$scenario" = missing-journal ]; then methods=("${methods[0]}"); fi ;;
      StatusReadOutboxInstrumentedTest)
        methods=(nativeLeaseSurvivesReopenAndOnlyExactObservationClosesIt lostLeasesBackOffAndStopAfterFiveStatusReadAttempts)
        if [ "$scenario" = duplicate-outbox ]; then methods=("${methods[0]}" "${methods[0]}"); fi ;;
      RecoveryProcessDeathReaderTest)
        methods=(newProcessFindsExactUnresolvedIdentities)
        if [ "$scenario" = wrong-reader ]; then methods=(unrelatedTest); fi ;;
      CategoryReviewJournalInstrumentedTest)
        if [ "$scenario" = adb-error ]; then exit 1; fi
        methods=(reopenPreservesNativeRequestAndWrongScopeCannotObserve invalidOriginVersionIdentityAndDecisionDoNotPrepare)
        if [ "$scenario" != missing-category ]; then methods+=(exactActorMerchantOriginAndRequestAreRequiredForObservation); fi ;;
      CategoryReviewJournalConcurrencyInstrumentedTest)
        methods=(simultaneousSameScopeCannotCreateTwoRequests simultaneousDifferentStoreAndCategoryStillHaveOnePendingPerActorMerchant differentActorsKeepSeparateLocalObligations) ;;
      *) exit 1 ;;
    esac
    result=0
    if [ "$scenario" = skip-concurrency ] && [ "$short" = CategoryReviewJournalConcurrencyInstrumentedTest ]; then result=-3; fi
    if [ "$scenario" = reader-failed ] && [ "$short" = RecoveryProcessDeathReaderTest ]; then result=-2; fi
    for method in "${methods[@]}"; do
      for code in 1 "$result"; do
        printf 'INSTRUMENTATION_STATUS: class=%s\nINSTRUMENTATION_STATUS: test=%s\nINSTRUMENTATION_STATUS_CODE: %s\n' "$cls" "$method" "$code"
      done
    done
    echo 'INSTRUMENTATION_CODE: -1' ;;
  *) exit 1 ;;
esac
'''


class InstrumentationRunnerTest(unittest.TestCase):
    def invoke(self, scenario, optimize=False):
        with tempfile.TemporaryDirectory(prefix="pos-fake-adb-") as tmp:
            root = Path(tmp)
            scripts = root / "scripts"
            scripts.mkdir()
            for name in ("ci-android-instrumentation.sh", "check-android-instrumentation-report.py"):
                shutil.copyfile(ROOT / "scripts" / name, scripts / name)
            fake_adb = root / "adb"
            fake_adb.write_text(MOCK_ADB)
            fake_adb.chmod(0o700)
            trace, summary = root / "trace.tsv", root / "summary.txt"
            env = dict(os.environ, PATH=str(root) + os.pathsep + os.environ["PATH"],
                       POS_EMULATOR_SERIAL="emulator-5554", POS_EMULATOR_AVD=AVD,
                       MOCK_ADB_TRACE=str(trace), MOCK_ADB_SCENARIO=scenario,
                       GITHUB_STEP_SUMMARY=str(summary), PYTHONOPTIMIZE="1" if optimize else "0")
            result = subprocess.run(["bash", str(scripts / "ci-android-instrumentation.sh"), "--run"],
                                    env=env, capture_output=True, text=True, timeout=20)
            calls = [line.rstrip("\t").split("\t") for line in trace.read_text().splitlines()]
            ran = [args[args.index("class") + 1].removeprefix(PREFIX) for args in calls if "instrument" in args]
            installs = sum("install" in args for args in calls)
            return result, ran, installs, summary.read_text() if summary.exists() else ""

    def check_failure(self, scenario, last=None, optimize=False):
        result, ran, installs, summary = self.invoke(scenario, optimize)
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(summary, "")
        if last is None:
            self.assertEqual(ran, [])
            self.assertEqual(installs, 0)
        else:
            self.assertEqual(ran, SUITES[:SUITES.index(last) + 1])
            self.assertEqual(installs, 2)

    def test_all_suites_and_summary(self):
        result, ran, installs, summary = self.invoke("good")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(ran, SUITES)
        self.assertEqual(installs, 2)
        self.assertIn("All six native category review", summary)
        self.assertIn("all five exact obligations", summary)

    def test_non_emulator_refused_before_install(self):
        self.check_failure("physical")

    def test_foreign_avd_refused_before_install(self):
        self.check_failure("wrong-avd")

    def test_missing_category_prevents_later_suites(self):
        self.check_failure("missing-category", SUITES[2])

    def test_skipped_concurrency_prevents_process_death(self):
        self.check_failure("skip-concurrency", SUITES[3])

    def test_adb_error_prevents_later_suites(self):
        self.check_failure("adb-error", SUITES[2])

    def test_writer_requires_marker_even_with_optimized_python(self):
        self.check_failure("writer-no-marker", SUITES[4], optimize=True)

    def test_writer_requires_crash_after_marker(self):
        self.check_failure("writer-crash-before-ready", SUITES[4])

    def test_writer_rejects_normal_exit_even_with_optimized_python(self):
        self.check_failure("writer-normal-exit", SUITES[4], optimize=True)

    def test_failed_reader_rejected_even_with_optimized_python(self):
        self.check_failure("reader-failed", SUITES[5], optimize=True)

    def test_missing_journal_prevents_later_suites(self):
        self.check_failure("missing-journal", SUITES[0], optimize=True)

    def test_duplicate_outbox_prevents_later_suites(self):
        self.check_failure("duplicate-outbox", SUITES[1])

    def test_wrong_reader_identity_rejected(self):
        self.check_failure("wrong-reader", SUITES[5], optimize=True)

    def test_writer_failure_before_ready_rejected(self):
        self.check_failure("writer-failed-before-ready", SUITES[4], optimize=True)

    def test_writer_requires_complete_ready_status(self):
        self.check_failure("writer-unpaired-marker", SUITES[4], optimize=True)
