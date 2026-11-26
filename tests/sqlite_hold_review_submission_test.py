"""Run exact Kotlin schema in SQLite; not Android instrumentation."""
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

SOURCE = (Path(__file__).resolve().parents[1] /
          "android/app/src/main/java/com/facposmobile/recovery/HoldReviewSubmissionJournal.kt").read_text()
NAMES = ("CREATE_TABLE", "ONE_PENDING", "NO_REPLACE", "OBSERVATION_ONLY", "NO_DELETE")

def new_id():
    return str(uuid.uuid4())

class HoldReviewTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "hold.db"
        self.db = sqlite3.connect(self.path)
        for name in NAMES:
            self.db.execute(re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1))
        self.db.commit()
        self.scope = ("a" * 64, new_id(), new_id(), new_id())
        self.target = tuple(new_id() for _ in range(4))
        self.request = new_id()

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def insert(self, scope=None, target=None, request=None, state="UNRESOLVED", verb="INSERT"):
        self.db.execute(verb + " INTO hold_review_submission VALUES(?,?,?,?,?,?,?,?,?,?)",
                        (*(scope or self.scope), *(target or self.target), request or self.request, state))
        self.db.commit()

    def reject(self, fn):
        with self.assertRaises(sqlite3.IntegrityError):
            fn()
        self.db.rollback()

    def observe(self, scope, target, request):
        result = self.db.execute(
            "UPDATE hold_review_submission SET state='OBSERVED' WHERE origin_hash=? AND actor_id=? "
            "AND merchant_id=? AND store_id=? AND terminal_id=? AND transaction_id=? "
            "AND case_id=? AND evidence_id=? AND request_id=? AND state='UNRESOLVED'",
            (*scope, *target, request)).rowcount
        self.db.commit()
        return result

    def test_restart_retains_exact_target_and_blocks_duplicate(self):
        self.insert()
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.assertEqual(self.db.execute("SELECT * FROM hold_review_submission").fetchone(),
                         (*self.scope, *self.target, self.request, "UNRESOLVED"))
        self.reject(lambda: self.insert(request=new_id(), target=tuple(new_id() for _ in range(4))))
        self.reject(lambda: self.insert(verb="INSERT OR REPLACE"))

    def test_scope_and_target_cas_then_evidence_still_unique(self):
        self.insert()
        for i in range(4):
            wrong = list(self.scope)
            wrong[i] = "b" * 64 if i == 0 else new_id()
            self.assertEqual(self.observe(tuple(wrong), self.target, self.request), 0)
            target = list(self.target)
            target[i] = new_id()
            self.assertEqual(self.observe(self.scope, tuple(target), self.request), 0)
        self.assertEqual(self.observe(self.scope, self.target, new_id()), 0)
        self.assertEqual(self.observe(self.scope, self.target, self.request), 1)
        self.assertEqual(self.observe(self.scope, self.target, self.request), 0)
        self.reject(lambda: self.insert(request=new_id()))
        self.reject(lambda: self.insert(verb="INSERT OR REPLACE"))
        self.insert(request=new_id(), target=tuple(new_id() for _ in range(4)))

    def test_history_immutable_and_initial_state_only(self):
        self.reject(lambda: self.insert(state="OBSERVED"))
        self.insert()
        self.reject(lambda: self.db.execute("UPDATE hold_review_submission SET state='OBSERVED', case_id=?", (new_id(),)))
        self.reject(lambda: self.db.execute("DELETE FROM hold_review_submission"))
        self.assertEqual(self.observe(self.scope, self.target, self.request), 1)
        self.reject(lambda: self.db.execute("UPDATE hold_review_submission SET state='UNRESOLVED'"))

    def test_different_actor_cannot_read_or_observe_original(self):
        self.insert()
        other = (self.scope[0], new_id(), *self.scope[2:])
        self.assertIsNone(self.db.execute(
            "SELECT request_id FROM hold_review_submission WHERE origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=?",
            other).fetchone())
        self.insert(scope=other, request=new_id())
        self.assertEqual(self.db.execute("SELECT count(*) FROM hold_review_submission").fetchone()[0], 2)

    def test_native_only_and_commit_before_readback(self):
        self.assertNotIn("@ReactMethod", SOURCE)
        self.assertNotIn("deleteDatabase(", SOURCE)
        self.assertIn("UUID.randomUUID()", SOURCE)
        self.assertLess(SOURCE.index("db.endTransaction()"), SOURCE.index("if (pending(scope) != expected)"))
        root = Path(__file__).resolve().parents[1] / "android/app/src/main/java/com/facposmobile"
        self.assertNotIn("HoldReviewSubmissionJournal", (root / "MainApplication.kt").read_text())

if __name__ == "__main__":
    unittest.main()
