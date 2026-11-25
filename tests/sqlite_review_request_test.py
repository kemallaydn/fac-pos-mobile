"""Native review request schema tests; not Android instrumentation."""
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

SOURCE = (Path(__file__).resolve().parents[1] /
          "android/app/src/main/java/com/facposmobile/recovery/LocalReviewRequestJournal.kt").read_text()

class ReviewRequestJournalTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "request.db"
        self.db = sqlite3.connect(self.path)
        for name in ("CREATE_TABLE", "NO_REPLACE", "NO_UPDATE", "NO_DELETE"):
            self.db.execute(re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1))
        self.db.commit()
        self.record = (1, "a"*64, *(str(uuid.uuid4()) for _ in range(8)))

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def insert(self, db, row):
        db.execute("INSERT INTO local_review_request VALUES(?,?,?,?,?,?,?,?,?,?)",row)

    def test_persistence_and_other_connection_cannot_replace(self):
        self.insert(self.db,self.record)
        self.db.commit()
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.assertEqual(self.record,self.db.execute("SELECT * FROM local_review_request").fetchone())
        other = sqlite3.connect(self.path)
        try:
            for verb in ("INSERT","INSERT OR REPLACE"):
                changed = (*self.record[:-1],str(uuid.uuid4()))
                with self.assertRaises(sqlite3.IntegrityError):
                    other.execute(verb+" INTO local_review_request VALUES(?,?,?,?,?,?,?,?,?,?)",changed)
                other.rollback()
        finally:
            other.close()
        self.assertEqual(self.record,self.db.execute("SELECT * FROM local_review_request").fetchone())

    def test_immutable_scope_and_no_deletion(self):
        self.insert(self.db,self.record)
        self.db.commit()
        for column in ("actor_id","merchant_id","store_id","terminal_id","transaction_id","case_id","evidence_id","request_id"):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute("UPDATE local_review_request SET "+column+"=?",(str(uuid.uuid4()),))
            self.db.rollback()
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM local_review_request")
        self.db.rollback()
        self.assertEqual(self.record,self.db.execute("SELECT * FROM local_review_request").fetchone())

    def test_rollback_and_invalid_scope(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.insert(self.db,(1,"G"*64,*self.record[2:]))
        self.db.rollback()
        self.insert(self.db,self.record)
        self.db.rollback()
        self.assertIsNone(self.db.execute("SELECT * FROM local_review_request").fetchone())
        self.insert(self.db,self.record)
        self.db.commit()
        self.assertEqual(self.record,self.db.execute("SELECT * FROM local_review_request").fetchone())

    def test_native_only_commit_readback_and_corruption_guard(self):
        self.assertIn("DatabaseErrorHandler",SOURCE)
        self.assertIn("UUID.randomUUID()",SOURCE)
        self.assertIn("if (stored != scope)",SOURCE)
        self.assertIn("if (pending(scope) != prepared)",SOURCE)
        self.assertNotIn("@ReactMethod",SOURCE)
        self.assertNotIn("deleteDatabase(",SOURCE)
        self.assertNotIn("INSERT OR REPLACE",SOURCE)

    def test_native_adapter_preserves_canonical_scope_and_has_no_bridge(self):
        native_dir = Path(__file__).resolve().parents[1] / "android/app/src/main/java/com/facposmobile/recovery"
        adapter = (native_dir / "LocalReviewRequestPreparation.kt").read_text()
        self.assertIn("SaleRecoveryScopeFactory.from(origin, actor, merchant, store, terminal)",adapter)
        self.assertIn("uuid(transaction), uuid(caseId)",adapter)
        self.assertIn("journal.prepare(exact, uuid(evidenceId))",adapter)
        self.assertIn("journal.pending(scope(",adapter)
        self.assertNotIn("@ReactMethod",adapter)
        self.assertNotIn("ReactPackage",adapter)
        self.assertNotIn("clear(",adapter)
        module = (native_dir / "ReviewRequestRecoveryModule.kt").read_text()
        application = (native_dir.parent / "MainApplication.kt").read_text()
        self.assertEqual(2,module.count("@ReactMethod"))
        self.assertNotIn("ReviewRequestRecovery",application)
        self.assertNotIn("class ReviewRequestRecoveryPackage",module)

if __name__ == "__main__":
    unittest.main()
