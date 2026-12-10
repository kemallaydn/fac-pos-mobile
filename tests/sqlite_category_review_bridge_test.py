"""Source-level checks, not Android instrumentation or compiled bridge evidence."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / "android/app/src/main/java/com/facposmobile"
MODULE = (NATIVE / "recovery/CategoryReviewJournalModule.kt").read_text()
ADAPTER = (NATIVE / "recovery/CategoryReviewSubmissionAdapter.kt").read_text()
APPLICATION = (NATIVE / "MainApplication.kt").read_text()
GRADLE = (ROOT / "android/app/build.gradle").read_text()
RUNTIME = (ROOT / "src/infrastructure/sqlite/RuntimeCategoryReviewJournal.ts").read_text()


class CategoryReviewBridgeTest(unittest.TestCase):
    def test_default_off_and_debug_only_registration(self):
        self.assertIn('buildConfigField "boolean", "CATEGORY_REVIEW_SUBMISSION_ENABLED", "false"', GRADLE)
        self.assertIn('(project.findProperty("facPosCategoryReviewSubmission") == "true").toString()', GRADLE)
        self.assertNotIn("facPosCategoryReviewSubmission", GRADLE.split("        release {", 1)[1])
        self.assertRegex(APPLICATION, r"if \(BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED\) \{\s+add\(CategoryReviewJournalPackage\(\)\)")
        self.assertIn("if (BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED)", MODULE)
        self.assertIn("check(BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED && !closed)", MODULE)

    def test_canonical_scope_and_exact_native_identity(self):
        self.assertIn("SaleRecoveryScopeFactory.originHash(origin)", ADAPTER)
        for field in ("actor", "merchant", "store", "category", "request"):
            self.assertIn("SaleRecoveryScopeFactory.uuid(" + field + ")", ADAPTER)
        self.assertIn('version.matches(Regex("0|[1-9][0-9]{0,11}"))', ADAPTER)
        self.assertIn("requestId.version() == 4 && requestId.variant() == 2", ADAPTER)

    def test_only_three_serialized_bridge_methods_and_no_reset(self):
        self.assertEqual(re.findall(r"@ReactMethod\s+fun (\w+)", MODULE), ["pending", "prepare", "observe"])
        self.assertIn("synchronized(lock)", MODULE)
        self.assertIn("closed = true", MODULE)
        self.assertIn("adapter.close()", MODULE)
        for code in (MODULE, ADAPTER):
            for forbidden in ("deleteDatabase(", "accessToken", "HttpURLConnection", "UUID.randomUUID()"):
                self.assertNotIn(forbidden, code)
        self.assertIn('putString("expectedVersion", record.target.expectedVersion.toString())', MODULE)

    def test_runtime_gate_requires_android_development_and_verified_native_port(self):
        self.assertIn("!__DEV__ || Platform.OS !== 'android'", RUNTIME)
        self.assertIn("isNativeCategoryReviewJournal(port) ? port : undefined", RUNTIME)
        self.assertIn("NativeModules.FacCategoryReviewJournal", RUNTIME)


if __name__ == "__main__":
    unittest.main()
