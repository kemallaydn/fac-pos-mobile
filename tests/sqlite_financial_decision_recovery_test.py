"""Execute exact Kotlin schema on file-backed SQLite, not Android instrumentation."""
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

SOURCE = (Path(__file__).resolve().parents[1] /
          "android/app/src/main/java/com/facposmobile/recovery/FinancialDecisionRecoveryJournal.kt").read_text()


class DecisionRecoveryTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "decision.db"
        self.db = sqlite3.connect(self.path)
        for name in ("CREATE_TABLE", "UNIQUE_UNRESOLVED", "NO_REPLACE", "OBSERVATION_ONLY", "NO_DELETE"):
            self.db.execute(re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1))
        self.db.commit()
        self.scope = ("a" * 64, *(str(uuid.uuid4()) for _ in range(3)))
        self.request = str(uuid.uuid4())

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def prepare(self, scope=None, request=None, clause=""):
        self.db.execute("INSERT " + clause + " INTO financial_decision_recovery VALUES(?,?,?,?,?,'UNRESOLVED')",
                        (*(scope or self.scope), request or self.request))
        self.db.commit()

    def pending(self, scope=None):
        return self.db.execute(
            "SELECT request_id FROM financial_decision_recovery WHERE origin_hash=? AND actor_id=? "
            "AND merchant_id=? AND store_id=? AND state='UNRESOLVED'", scope or self.scope).fetchall()

    def observe(self, scope, request, state):
        changed = self.db.execute(
            "UPDATE financial_decision_recovery SET state=? WHERE origin_hash=? AND actor_id=? "
            "AND merchant_id=? AND store_id=? AND request_id=? AND state='UNRESOLVED'",
            (state, *scope, request)).rowcount
        self.db.commit()
        return changed

    def test_reopen_scope_and_terminal_cas(self):
        self.prepare()
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.assertEqual([(self.request,)], self.pending())
        other = ("b" * 64, *self.scope[1:])
        self.assertEqual([], self.pending(other))
        self.assertEqual(0, self.observe(other, self.request, "REJECTED"))
        self.assertEqual(0, self.observe(self.scope, str(uuid.uuid4()), "REJECTED"))
        self.assertEqual(1, self.observe(self.scope, self.request, "REJECTED"))
        self.assertEqual(0, self.observe(self.scope, self.request, "APPROVED"))
        self.assertEqual([], self.pending())
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.assertEqual("REJECTED", self.db.execute("SELECT state FROM financial_decision_recovery").fetchone()[0])
        self.prepare(request=str(uuid.uuid4()))

    def test_no_replace_or_duplicate_unresolved_even_across_connections(self):
        self.prepare()
        with sqlite3.connect(self.path) as other:
            for request in (self.request, str(uuid.uuid4())):
                with self.assertRaises(sqlite3.IntegrityError):
                    other.execute("INSERT OR REPLACE INTO financial_decision_recovery VALUES(?,?,?,?,?,'UNRESOLVED')",
                                  (*self.scope, request))
        self.assertEqual([(self.request,)], self.pending())
        self.observe(self.scope, self.request, "EXPIRED")
        with self.assertRaises(sqlite3.IntegrityError):
            self.prepare(clause="OR REPLACE")
        self.db.rollback()

    def test_no_delete_scope_rewrite_or_unresolved_observation(self):
        self.prepare()
        for sql in ("DELETE FROM financial_decision_recovery",
                    "UPDATE financial_decision_recovery SET state='UNRESOLVED'",
                    "UPDATE financial_decision_recovery SET state='REJECTED',origin_hash='" + "b"*64 + "'"):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(sql)
            self.db.rollback()
        self.assertEqual([(self.request,)], self.pending())

    def test_independent_scope_and_no_terminal_insert(self):
        self.prepare()
        other = (self.scope[0], str(uuid.uuid4()), *self.scope[2:])
        self.prepare(scope=other)
        self.assertEqual([(self.request,)], self.pending(other))
        self.assertEqual(1, self.observe(other, self.request, "APPROVED"))
        self.assertEqual([(self.request,)], self.pending())
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO financial_decision_recovery VALUES(?,?,?,?,?,'REJECTED')",
                            (*other, str(uuid.uuid4())))
        self.db.rollback()

    def test_native_boundary_is_dormant_and_non_destructive(self):
        self.assertIn("PRAGMA synchronous=FULL", SOURCE)
        self.assertIn("DatabaseErrorHandler { _ -> throw SQLiteException", SOURCE)
        self.assertNotIn("@ReactMethod", SOURCE)
        self.assertNotIn("deleteDatabase(", SOURCE)


if __name__ == "__main__":
    unittest.main()
