"""Execute exact native journal SQL on SQLite; not an Android instrumentation test."""
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / "android/app/src/main/java/com/facposmobile"
SOURCE = (NATIVE / "recovery/CategoryReviewSubmissionJournal.kt").read_text()
NAMES = ("CREATE_TABLE", "ONE_PENDING", "NO_REPLACE", "OBSERVATION_ONLY", "NO_DELETE")


def new_id():
    return str(uuid.uuid4())


class CategoryReviewSubmissionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "category_review.db"
        self.db = sqlite3.connect(self.path)
        for name in NAMES:
            sql = re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1)
            self.db.execute(sql)
        self.db.commit()
        self.scope = ("a" * 64, new_id(), new_id(), new_id())
        self.target = (new_id(), 0, "READY_FOR_FURTHER_VERIFICATION")
        self.request = new_id()

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def insert(self, scope=None, target=None, request=None, state="UNRESOLVED", verb="INSERT"):
        self.db.execute(verb + " INTO category_review_submission VALUES(?,?,?,?,?,?,?,?,?)",
                        (*(scope or self.scope), *(target or self.target), request or self.request, state))
        self.db.commit()

    def reject(self, fn):
        with self.assertRaises(sqlite3.IntegrityError):
            fn()
        self.db.rollback()

    def observe(self, scope, target, request):
        changed = self.db.execute(
            "UPDATE category_review_submission SET state='OBSERVED' "
            "WHERE origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=? "
            "AND category_id=? AND expected_version=? AND decision=? AND request_id=? "
            "AND state='UNRESOLVED'", (*scope, *target, request)).rowcount
        self.db.commit()
        return changed

    def test_restart_preserves_exact_intent(self):
        self.insert()
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.assertEqual(self.db.execute("SELECT * FROM category_review_submission").fetchone(),
                         (*self.scope, *self.target, self.request, "UNRESOLVED"))
        self.reject(lambda: self.insert(request=new_id()))
        self.reject(lambda: self.insert(verb="INSERT OR REPLACE"))

    def test_pending_blocks_new_category_and_other_store_for_same_actor_merchant_origin(self):
        self.insert()
        other_store = (*self.scope[:3], new_id())
        other_target = (new_id(), 2, "NEEDS_REVISION")
        self.reject(lambda: self.insert(target=other_target, request=new_id()))
        self.reject(lambda: self.insert(scope=other_store, target=other_target, request=new_id()))
        self.assertEqual(self.observe(other_store, self.target, self.request), 0)
        self.assertEqual(self.observe(self.scope, self.target, self.request), 1)
        self.insert(scope=other_store, target=other_target, request=new_id())

    def test_exact_scope_and_target_compare_and_set(self):
        self.insert()
        for i in range(4):
            wrong = list(self.scope)
            wrong[i] = "b" * 64 if i == 0 else new_id()
            self.assertEqual(self.observe(tuple(wrong), self.target, self.request), 0)
        for wrong in ((new_id(), *self.target[1:]),
                      (self.target[0], 1, self.target[2]),
                      (*self.target[:2], "NEEDS_REVISION")):
            self.assertEqual(self.observe(self.scope, wrong, self.request), 0)
        self.assertEqual(self.observe(self.scope, self.target, new_id()), 0)
        self.assertEqual(self.observe(self.scope, self.target, self.request), 1)
        self.assertEqual(self.observe(self.scope, self.target, self.request), 0)

    def test_observed_version_cannot_be_replaced_but_new_version_can_be_prepared(self):
        self.insert()
        self.assertEqual(self.observe(self.scope, self.target, self.request), 1)
        other_store = (*self.scope[:3], new_id())
        self.reject(lambda: self.insert(request=new_id()))
        self.reject(lambda: self.insert(scope=other_store, request=new_id(),
                                        target=(*self.target[:2], "NEEDS_REVISION")))
        self.reject(lambda: self.insert(verb="INSERT OR REPLACE"))
        self.insert(target=(self.target[0], 1, "NEEDS_REVISION"), request=new_id())
        self.assertEqual(self.db.execute("SELECT count(*) FROM category_review_submission").fetchone()[0], 2)

    def test_invalid_initial_state_version_decision_and_request_are_rejected(self):
        self.reject(lambda: self.insert(state="OBSERVED"))
        for version in (-1, 1000000000000, 0.5, "not-a-version"):
            self.reject(lambda: self.insert(target=(self.target[0], version, self.target[2])))
        self.reject(lambda: self.insert(target=(*self.target[:2], "APPROVED")))
        self.reject(lambda: self.insert(request=str(uuid.uuid1())))
        self.insert(target=(self.target[0], 999999999999, "NEEDS_REVISION"))

    def test_history_cannot_mutate_or_delete(self):
        self.insert()
        self.reject(lambda: self.db.execute(
            "UPDATE category_review_submission SET state='OBSERVED', expected_version=1"))
        self.reject(lambda: self.db.execute(
            "UPDATE category_review_submission SET decision='NEEDS_REVISION'"))
        self.reject(lambda: self.db.execute("DELETE FROM category_review_submission"))
        self.assertEqual(self.observe(self.scope, self.target, self.request), 1)
        self.reject(lambda: self.db.execute("UPDATE category_review_submission SET state='UNRESOLVED'"))
        self.reject(lambda: self.db.execute("DELETE FROM category_review_submission"))

    def test_distinct_actor_or_origin_isolation(self):
        self.insert()
        for other in ((self.scope[0], new_id(), *self.scope[2:]),
                      ("b" * 64, *self.scope[1:])):
            self.assertEqual(self.observe(other, self.target, self.request), 0)
            self.insert(scope=other, request=new_id())
        self.assertEqual(self.db.execute("SELECT count(*) FROM category_review_submission").fetchone()[0], 3)

    def test_native_only_commits_before_returning_request(self):
        self.assertNotIn("@ReactMethod", SOURCE)
        self.assertNotIn("deleteDatabase(", SOURCE)
        self.assertIn("UUID.randomUUID()", SOURCE)
        self.assertIn("PRAGMA synchronous=FULL", SOURCE)
        self.assertLess(SOURCE.index("db.endTransaction()"), SOURCE.index("if (pending(scope) != expected)"))
        self.assertNotIn("CategoryReviewSubmissionJournal", (NATIVE / "MainApplication.kt").read_text())


if __name__ == "__main__":
    unittest.main()
