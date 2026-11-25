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

    def test_staged_mutation_bridge_is_not_registered(self):
        code = (ROOT / "recovery/HoldReviewJournalModule.kt").read_text()
        self.assertEqual(code.count("@ReactMethod"), 3)
        self.assertIn("adapter.prepare(", code)
        self.assertIn("adapter.observe(", code)
        self.assertNotIn("deleteDatabase(", code)
        self.assertNotIn("HoldReviewJournalPackage", (ROOT / "MainApplication.kt").read_text())

if __name__ == "__main__":
    unittest.main()
