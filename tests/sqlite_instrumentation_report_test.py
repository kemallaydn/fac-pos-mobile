"""Synthetic Android SQLite instrumentation report regressions (no emulator)."""
import importlib.util
from pathlib import Path
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/check-android-instrumentation-report.py"
SPEC = importlib.util.spec_from_file_location("instrumentation_report", SCRIPT)
REPORT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(REPORT)
CLASS = "com.facposmobile.recovery.CategoryReviewJournalInstrumentedTest"
METHODS = ["one", "two", "three"]
END = "INSTRUMENTATION_CODE: -1\n"


def status(method, code, cls=CLASS):
    return (f"INSTRUMENTATION_STATUS: class={cls}\n"
            f"INSTRUMENTATION_STATUS: test={method}\n"
            f"INSTRUMENTATION_STATUS_CODE: {code}\n")


def pair(method, cls=CLASS):
    return status(method, 1, cls) + status(method, 0, cls)


class InstrumentationReportTest(unittest.TestCase):
    def check(self, log):
        REPORT.verify(log, CLASS, METHODS)

    def test_all_distinct_pass(self):
        self.check("".join(pair(m) for m in METHODS) + END)

    def test_crlf(self):
        self.check(("".join(pair(m) for m in METHODS) + END).replace("\n", "\r\n"))

    def test_missing_test(self):
        with self.assertRaises(ValueError):
            self.check(pair("one") + pair("two") + END)

    def test_repeated_same_test(self):
        with self.assertRaises(ValueError):
            self.check(pair("one") * 3 + END)

    def test_wrong_class(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m, "wrong.Class") for m in METHODS) + END)

    def test_wrong_method(self):
        with self.assertRaises(ValueError):
            self.check(pair("one") + pair("two") + pair("other") + END)

    def test_pass_without_start(self):
        with self.assertRaises(ValueError):
            self.check("".join(status(m, 0) for m in METHODS) + END)

    def test_repeated_completion(self):
        with self.assertRaises(ValueError):
            self.check(pair("one") + status("one", 0) + pair("two") + pair("three") + END)

    def test_nonpassing_statuses(self):
        for code in (-1, -2, -3, -4, 2):
            with self.subTest(code=code), self.assertRaises(ValueError):
                self.check(status("one", 1) + status("one", code) + END)

    def test_no_terminal_result(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m) for m in METHODS))

    def test_bad_terminal_result(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m) for m in METHODS) + "INSTRUMENTATION_CODE: 0\n")

    def test_duplicate_terminal_result(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m) for m in METHODS) + END * 2)

    def test_status_after_terminal(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m) for m in METHODS) + END + pair("one"))

    def test_missing_identity(self):
        with self.assertRaises(ValueError):
            self.check("INSTRUMENTATION_STATUS_CODE: 0\n" * 3 + END)

    def test_failure_result(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m) for m in METHODS) + "INSTRUMENTATION_RESULT: shortMsg=Process crashed\n" + END)

    def test_duplicate_identity(self):
        with self.assertRaises(ValueError):
            self.check(f"INSTRUMENTATION_STATUS: class={CLASS}\n" + pair("one") + END)

    def test_incomplete_bundle(self):
        with self.assertRaises(ValueError):
            self.check("".join(pair(m) for m in METHODS) + f"INSTRUMENTATION_STATUS: class={CLASS}\n" + END)
