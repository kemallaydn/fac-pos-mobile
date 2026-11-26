"""Exercise the exact Android journal schema with durable SQLite files; not Android instrumentation."""
import hashlib
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "android/app/src/main/java/com/facposmobile/recovery/StatusReadOutboxJournal.kt").read_text()
SCHEMA = ("CREATE_WORK", "CREATE_HISTORY", "NO_REPLACE", "VALID_TRANSITION", "NO_DELETE",
          "HISTORY_INSERT_GUARD", "HISTORY_NO_UPDATE", "HISTORY_NO_DELETE", "RECORD_INSERT", "RECORD_UPDATE")
KEY = "origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=? AND kind=? AND intent_id=?"

def uid():
    return str(uuid.uuid4())

class StatusReadOutboxTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "status.db"
        self.db = sqlite3.connect(self.path)
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.execute("PRAGMA synchronous=FULL")
        for name in SCHEMA:
            self.db.execute(re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1))
        self.scope = ("a" * 64, uid(), uid(), uid())
        self.transaction, self.terminal = uid(), uid()
        self.kind, self.intent = "SALE_STATUS", self.transaction
        self.key = (*self.scope, self.kind, self.intent)
        self.digest = hashlib.sha256("\n".join(("fac-pos-status-read:v1", *self.scope, self.kind, self.intent,
                                               self.terminal, self.transaction, "-", "-", "-")).encode()).hexdigest()

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def insert(self, kind=None, transaction=None, scope=None, case=None, request=None, evidence=None, verb="INSERT"):
        kind, transaction, scope = kind or self.kind, transaction or self.transaction, scope or self.scope
        intent = request if kind == "HOLD_REVIEW_STATUS" else transaction
        self.db.execute(verb + " INTO status_read_outbox VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        (*scope, kind, intent, self.terminal, transaction, case, request, evidence, self.digest,
                         "READY", 0, 0, 1000, None, None, 1000, 1000, "ENQUEUED"))
        self.db.commit()

    def row(self):
        return self.db.execute("SELECT state,attempts,version,next_attempt_at,lease_token,lease_until,last_event "
                               "FROM status_read_outbox WHERE " + KEY, self.key).fetchone()

    def claim(self, version=0, now=1000, token=None, db=None):
        token = token or uid()
        conn = db or self.db
        changed = conn.execute("UPDATE status_read_outbox SET state='LEASED',attempts=attempts+1,version=version+1,"
                               "lease_token=?,lease_until=?,updated_at=?,last_event='LEASED' WHERE " + KEY +
                               " AND state='READY' AND version=? AND next_attempt_at<=?",
                               (token, now + 30000, now, *self.key, version, now)).rowcount
        conn.commit()
        return changed, token

    def finish(self, state, event, version, token, now, due=None):
        due = self.row()[3] if due is None else due
        changed = self.db.execute("UPDATE status_read_outbox SET state=?,version=version+1,next_attempt_at=?,"
                                 "lease_token=NULL,lease_until=NULL,updated_at=?,last_event=? WHERE " + KEY +
                                 " AND state='LEASED' AND version=? AND lease_token=? AND reference_sha=?",
                                 (state, due, now, event, *self.key, version, token, self.digest)).rowcount
        self.db.commit()
        return changed

    def reject(self, operation):
        with self.assertRaises(sqlite3.IntegrityError):
            operation()
        self.db.rollback()

    def test_reopen_preserves_intent_reference_and_trigger_history(self):
        self.insert()
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.assertEqual(self.row(), ("READY", 0, 0, 1000, None, None, "ENQUEUED"))
        self.assertEqual(self.db.execute("SELECT intent_id,reference_sha FROM status_read_outbox").fetchone(),
                         (self.intent, self.digest))
        self.assertEqual(self.db.execute("SELECT version,event FROM status_read_outbox_history").fetchall(), [(0, "ENQUEUED")])
        self.reject(lambda: self.insert(verb="INSERT OR REPLACE"))

    def test_two_connections_cannot_claim_one_version_twice(self):
        self.insert()
        second = sqlite3.connect(self.path)
        try:
            changed, token = self.claim()
            self.assertEqual(changed, 1)
            self.assertEqual(self.claim(db=second)[0], 0)
            self.assertEqual(self.row()[4], token)
        finally:
            second.close()

    def test_expired_lease_delays_only_read_retry_and_fences_old_worker(self):
        self.insert()
        _, first = self.claim()
        self.db.close()
        self.db = sqlite3.connect(self.path)
        self.reject(lambda: self.finish("OBSERVED", "READ_OBSERVED", 1, first, 31000))
        self.assertEqual(self.finish("READY", "LEASE_EXPIRED", 1, first, 31000, 32000), 1)
        self.assertEqual(self.claim(2, 31999)[0], 0)
        _, second = self.claim(2, 32000)
        self.assertNotEqual(first, second)
        self.assertEqual(self.finish("OBSERVED", "READ_OBSERVED", 1, first, 32001), 0)
        self.assertEqual(self.finish("OBSERVED", "READ_OBSERVED", 3, second, 32001), 1)
        self.assertEqual(self.row()[0], "OBSERVED")
        self.assertEqual(self.db.execute("SELECT event FROM status_read_outbox_history ORDER BY version").fetchall(),
                         [("ENQUEUED",), ("LEASED",), ("LEASE_EXPIRED",), ("LEASED",), ("READ_OBSERVED",)])

    def test_retry_delay_and_five_attempt_limit_are_enforced(self):
        self.insert()
        now = 1000
        for attempt in range(1, 6):
            self.assertEqual(self.claim((attempt - 1) * 2, now)[0], 1)
            token = self.row()[4]
            if attempt < 5:
                self.reject(lambda: self.finish("READY", "RETRY", attempt * 2 - 1, token, now + 1, now + 2))
                self.assertEqual(self.finish("READY", "RETRY", attempt * 2 - 1, token, now + 1, now + 1001), 1)
                now += 1001
            else:
                self.reject(lambda: self.finish("READY", "RETRY", 9, token, now + 1, now + 1001))
                self.assertEqual(self.finish("MANUAL_REVIEW", "EXHAUSTED", 9, token, now + 1), 1)
        self.assertEqual(self.row()[:3], ("MANUAL_REVIEW", 5, 10))
        self.assertEqual(self.claim(10, now + 999999)[0], 0)
        self.assertEqual(self.db.execute("SELECT count(*) FROM status_read_outbox_history").fetchone()[0], 11)

    def test_history_failure_rolls_back_work_transition(self):
        self.insert()
        _, token = self.claim()
        self.db.execute("CREATE TRIGGER fail_observation BEFORE INSERT ON status_read_outbox_history "
                        "WHEN NEW.version=2 BEGIN SELECT RAISE(ABORT,'simulated journal failure'); END")
        self.db.commit()
        self.reject(lambda: self.finish("OBSERVED", "READ_OBSERVED", 1, token, 1001))
        self.assertEqual(self.row()[:3], ("LEASED", 1, 1))
        self.assertEqual(self.db.execute("SELECT count(*) FROM status_read_outbox_history").fetchone()[0], 2)

    def test_target_scope_reference_and_history_are_immutable(self):
        self.insert()
        for column in ("origin_hash", "actor_id", "merchant_id", "store_id", "terminal_id", "transaction_id", "reference_sha"):
            value = "b" * 64 if column in ("origin_hash", "reference_sha") else uid()
            self.reject(lambda c=column, v=value: self.db.execute("UPDATE status_read_outbox SET " + c + "=?", (v,)))
        for sql in ("DELETE FROM status_read_outbox", "UPDATE status_read_outbox_history SET event='LEASED'",
                    "DELETE FROM status_read_outbox_history", "INSERT OR REPLACE INTO status_read_outbox_history SELECT * FROM status_read_outbox_history"):
            self.reject(lambda statement=sql: self.db.execute(statement))
        other = (self.scope[0], uid(), *self.scope[2:])
        self.assertIsNone(self.db.execute("SELECT * FROM status_read_outbox WHERE " + KEY,
                                         (*other, self.kind, self.intent)).fetchone())

    def test_unrecognized_mutation_kind_and_incomplete_hold_target_are_rejected(self):
        for kind in ("CHARGE", "REFUND", "PRINT", "CLOSE_DAY", "SUBMIT", "SYNC"):
            self.reject(lambda k=kind: self.insert(kind=k))
        request = uid()
        self.reject(lambda: self.insert(kind="HOLD_REVIEW_STATUS", request=request))
        self.insert(kind="HOLD_REVIEW_STATUS", case=uid(), request=request, evidence=uid())
        self.assertEqual(self.db.execute("SELECT intent_id,request_id FROM status_read_outbox").fetchone(), (request, request))

    def test_bounded_unfinished_queue_and_no_registered_runtime(self):
        for _ in range(200):
            self.insert(transaction=uid())
        self.reject(lambda: self.insert(transaction=uid()))
        app = (ROOT / "android/app/src/main/java/com/facposmobile/MainApplication.kt").read_text()
        self.assertNotIn("StatusReadOutboxPackage", app)
        self.assertNotIn("deleteDatabase(", SOURCE)
        self.assertNotIn("@ReactMethod", SOURCE)
        self.assertIn("DatabaseErrorHandler", SOURCE)

if __name__ == "__main__":
    unittest.main()
