"""Source-level native bridge boundary; no Android compilation."""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "android/app/src/main/java/com/facposmobile"

class HoldReviewBridgeTest(unittest.TestCase):
    def test_only_pending_is_exposed(self):
        code = (ROOT / "recovery/HoldReviewReadModule.kt").read_text()
        self.assertEqual(code.count("@ReactMethod"), 1)
        self.assertIn("adapter.pending(origin, actor, merchant, store)", code)
        for prohibited in ("adapter.prepare(", "adapter.observe(", "deleteDatabase("):
            self.assertNotIn(prohibited, code)
        self.assertIn("add(HoldReviewReadPackage())", (ROOT / "MainApplication.kt").read_text())

    def test_mutation_bridge_requires_explicit_debug_build_opt_in(self):
        code = (ROOT / "recovery/HoldReviewJournalModule.kt").read_text()
        self.assertEqual(code.count("@ReactMethod"), 3)
        self.assertIn("adapter.prepare(", code)
        self.assertIn("adapter.observe(", code)
        self.assertNotIn("deleteDatabase(", code)
        application = (ROOT / "MainApplication.kt").read_text()
        self.assertIn("if (BuildConfig.DEBUG && BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED) {", application)
        self.assertIn("add(HoldReviewJournalPackage())", application)
        self.assertIn("check(BuildConfig.DEBUG && BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED)", code)
        self.assertIn('"submissionEnabled" to (BuildConfig.DEBUG && BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED)', code)
        gradle = (ROOT.parents[4] / "build.gradle").read_text()
        self.assertIn('buildConfigField "boolean", "HOLD_REVIEW_SUBMISSION_ENABLED", "false"', gradle)
        self.assertIn('(project.findProperty("facPosHoldReviewSubmission") == "true").toString()', gradle)
        self.assertNotIn('facPosHoldReviewSubmission', gradle.split('        release {', 1)[1])

if __name__ == "__main__":
    unittest.main()

