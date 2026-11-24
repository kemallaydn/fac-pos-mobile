"""Run the exact Kotlin-declared schema on real Python stdlib SQLite.

Not Android instrumentation: SQLiteOpenHelper, process death, storage loss,
device encryption and native compiler behavior still require Android tests.
"""
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "android/app/src/main/java/com/facposmobile/recovery/LocalSaleRecoveryJournal.kt").read_text(encoding="utf-8")


def statement(name):
    match = re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S)
    if not match:
        raise AssertionError("Missing Kotlin SQL: " + name)
    return match.group(1)


class JournalSchemaTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "recovery.db"
        self.db = sqlite3.connect(self.path)
        for name in ("CREATE_TABLE", "IMMUTABLE_SCOPE_AND_STATE", "NO_DELETE", "NO_REPLACE"):
            self.db.execute(statement(name))
        self.db.commit()
        self.ids = tuple(str(uuid.uuid4()) for _ in range(4))

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def prepare(self):
        self.db.execute(
            "INSERT INTO local_sale_recovery VALUES (1, ?, ?, ?, ?, 'PREPARED')", self.ids
        )
        self.db.commit()

    def transition(self, identity, expected, next_state):
        result = self.db.execute(
            "UPDATE local_sale_recovery SET state=? WHERE slot=1 AND transaction_id=? AND state=?",
            (next_state, identity, expected),
        ).rowcount
        self.db.commit()
        return result

    def state(self):
        return self.db.execute("SELECT transaction_id,state FROM local_sale_recovery").fetchone()

    def reopen(self):
        self.db.close()
        self.db = sqlite3.connect(self.path)

    def test_metadata_survives_close_and_reopen_at_each_state(self):
        self.prepare()
        self.reopen()
        self.assertEqual((self.ids[0], "PREPARED"), self.state())
        self.assertEqual(1, self.transition(self.ids[0], "PREPARED", "DISPATCHING"))
        self.reopen()
        self.assertEqual((self.ids[0], "DISPATCHING"), self.state())
        self.assertEqual(1, self.transition(self.ids[0], "DISPATCHING", "UNKNOWN"))
        self.reopen()
        self.assertEqual((self.ids[0], "UNKNOWN"), self.state())

    def test_initial_insert_cannot_skip_prepared_state(self):
        for state in ("DISPATCHING", "UNKNOWN"):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(
                    "INSERT INTO local_sale_recovery VALUES (1,?,?,?,?,?)",
                    (*self.ids, state),
                )
            self.db.rollback()
            self.assertIsNone(self.state())
        self.prepare()
        self.assertEqual((self.ids[0], "PREPARED"), self.state())

    def test_wrong_id_stale_state_and_duplicate_start_do_not_change_record(self):
        self.prepare()
        self.assertEqual(0, self.transition(str(uuid.uuid4()), "PREPARED", "DISPATCHING"))
        self.assertEqual(1, self.transition(self.ids[0], "PREPARED", "DISPATCHING"))
        self.assertEqual(0, self.transition(self.ids[0], "PREPARED", "DISPATCHING"))
        self.assertEqual((self.ids[0], "DISPATCHING"), self.state())

    def test_no_replacement_deletion_identity_rewrite_or_skipped_transition(self):
        self.prepare()
        other = tuple(str(uuid.uuid4()) for _ in range(4))
        for sql, args in [
            ("INSERT INTO local_sale_recovery VALUES (1,?,?,?,?,'PREPARED')", other),
            ("INSERT OR REPLACE INTO local_sale_recovery VALUES (1,?,?,?,?,'PREPARED')", other),
            ("DELETE FROM local_sale_recovery", ()),
            ("UPDATE local_sale_recovery SET state='UNKNOWN'", ()),
            ("UPDATE local_sale_recovery SET state='DISPATCHING',merchant_id=?", (other[1],)),
        ]:
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(sql, args)
            self.db.rollback()
            self.assertEqual((self.ids[0], "PREPARED"), self.state())

    def test_unknown_cannot_be_reset_or_overwritten_by_second_connection(self):
        self.prepare()
        self.transition(self.ids[0], "PREPARED", "DISPATCHING")
        self.transition(self.ids[0], "DISPATCHING", "UNKNOWN")
        with sqlite3.connect(self.path) as other:
            with self.assertRaises(sqlite3.IntegrityError):
                other.execute("UPDATE local_sale_recovery SET state='PREPARED'")
            with self.assertRaises(sqlite3.IntegrityError):
                other.execute(
                    "INSERT OR REPLACE INTO local_sale_recovery VALUES (1,?,?,?,?,'PREPARED')",
                    tuple(str(uuid.uuid4()) for _ in range(4)),
                )
        self.assertEqual((self.ids[0], "UNKNOWN"), self.state())

    def test_native_boundary_has_no_bridge_or_automatic_corruption_delete(self):
        self.assertIn("DatabaseErrorHandler { _ -> throw SQLiteException", SOURCE)
        self.assertIn("PRAGMA synchronous=FULL", SOURCE)
        self.assertIn("db.insertOrThrow", SOURCE)
        self.assertNotIn("@ReactMethod", SOURCE)
        self.assertNotIn("deleteDatabase(", SOURCE)
        self.assertNotIn("CONFLICT_REPLACE", SOURCE)


if __name__ == "__main__":
    unittest.main()
