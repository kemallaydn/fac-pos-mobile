"""Exact Kotlin V1/V2 SQL migration tests, not Android instrumentation."""
import re
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path

SOURCE = (Path(__file__).resolve().parents[1] /
          "android/app/src/main/java/com/facposmobile/recovery/LocalSaleRecoveryJournal.kt").read_text()
V1 = ("CREATE_TABLE", "IMMUTABLE_SCOPE_AND_STATE", "NO_DELETE", "NO_REPLACE")
V2 = ("ADD_ORIGIN", "ADD_ACTOR", "REQUIRE_BINDING", "IMMUTABLE_BINDING", "NO_UNBOUND_TRANSITION")


def sql(name):
    return re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1)


class SaleJournalV2Test(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "sale.db"
        self.db = sqlite3.connect(self.path)
        for name in V1:
            self.db.execute(sql(name))
        self.db.commit()
        self.ids = tuple(str(uuid.uuid4()) for _ in range(4))
        self.origin = "a" * 64
        self.actor = str(uuid.uuid4())

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def migrate(self):
        with self.db:
            for name in V2:
                self.db.execute(sql(name))

    def insert_bound(self, origin=None, actor=None):
        self.db.execute("INSERT INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED',?,?)",
                        (*self.ids, origin, actor))
        self.db.commit()

    def reopen(self):
        self.db.close()
        self.db = sqlite3.connect(self.path)

    def row(self):
        return self.db.execute("SELECT * FROM local_sale_recovery").fetchone()

    def reject(self, statement, args=()):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(statement, args)
        self.db.rollback()

    def transition(self, origin, actor, store, expected, target):
        changed = self.db.execute(
            "UPDATE local_sale_recovery SET state=? WHERE slot=1 AND transaction_id=? AND state=? "
            "AND origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=? AND terminal_id=?",
            (target,self.ids[0],expected,origin,actor,self.ids[1],store,self.ids[3])).rowcount
        self.db.commit()
        return changed

    def test_v1_history_survives_migration_and_cannot_be_adopted(self):
        self.db.execute("INSERT INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED')",self.ids)
        self.db.execute("UPDATE local_sale_recovery SET state='DISPATCHING'")
        self.db.commit()
        self.migrate()
        self.reopen()
        self.assertEqual((1,*self.ids,"DISPATCHING",None,None),self.row())
        self.reject("UPDATE local_sale_recovery SET origin_hash=?,actor_id=?,state='UNKNOWN'",(self.origin,self.actor))
        self.reject("UPDATE local_sale_recovery SET state='UNKNOWN'")
        self.reject("DELETE FROM local_sale_recovery")
        self.reject("INSERT OR REPLACE INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED',?,?)",
                    (*self.ids,self.origin,self.actor))
        self.assertEqual((1,*self.ids,"DISPATCHING",None,None),self.row())

    def test_empty_v1_upgrades_and_new_insert_requires_binding(self):
        self.migrate()
        for origin,actor in [(None,None),(self.origin,None),(None,self.actor),("G"*64,self.actor)]:
            self.reject("INSERT INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED',?,?)",(*self.ids,origin,actor))
        self.insert_bound(self.origin,self.actor)
        self.reopen()
        self.assertEqual((1,*self.ids,"PREPARED",self.origin,self.actor),self.row())

    def test_scoped_cas_and_immutability(self):
        self.migrate()
        self.insert_bound(self.origin,self.actor)
        self.assertEqual(0,self.transition("b"*64,self.actor,self.ids[2],"PREPARED","DISPATCHING"))
        self.assertEqual(0,self.transition(self.origin,str(uuid.uuid4()),self.ids[2],"PREPARED","DISPATCHING"))
        self.assertEqual(0,self.transition(self.origin,self.actor,str(uuid.uuid4()),"PREPARED","DISPATCHING"))
        self.reject("UPDATE local_sale_recovery SET state='DISPATCHING',actor_id=?",(str(uuid.uuid4()),))
        self.reject("UPDATE local_sale_recovery SET state='DISPATCHING',origin_hash=?",("b"*64,))
        self.assertEqual(1,self.transition(self.origin,self.actor,self.ids[2],"PREPARED","DISPATCHING"))
        self.reopen()
        self.assertEqual(0,self.transition(self.origin,self.actor,self.ids[2],"PREPARED","DISPATCHING"))
        self.assertEqual(1,self.transition(self.origin,self.actor,self.ids[2],"DISPATCHING","UNKNOWN"))
        self.reject("DELETE FROM local_sale_recovery")
        self.assertEqual((1,*self.ids,"UNKNOWN",self.origin,self.actor),self.row())

    def test_v2_duplicate_start_from_second_connection_is_blocked(self):
        self.migrate()
        self.insert_bound(self.origin,self.actor)
        before = self.row()
        other_ids = tuple(str(uuid.uuid4()) for _ in range(4))
        other = sqlite3.connect(self.path)
        try:
            for verb in ("INSERT", "INSERT OR REPLACE"):
                with self.assertRaises(sqlite3.IntegrityError):
                    other.execute(verb + " INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED',?,?)",
                                  (*other_ids,"b"*64,str(uuid.uuid4())))
                other.rollback()
        finally:
            other.close()
        self.reopen()
        self.assertEqual(before,self.row())

    def test_preparation_adapter_is_native_only_and_verifies_readback(self):
        native_dir = Path(__file__).resolve().parents[1] / "android/app/src/main/java/com/facposmobile/recovery"
        adapter = (native_dir / "LocalSalePreparation.kt").read_text()
        bridge = (native_dir / "SaleRecoveryReadModule.kt").read_text()
        self.assertIn("SaleRecoveryScopeFactory.from(",adapter)
        self.assertIn("SaleRecoveryScopeFactory.from(",bridge)
        self.assertIn("journal.prepare(scope)",adapter)
        self.assertIn("journal.pendingFor(scope)",adapter)
        self.assertNotIn("@ReactMethod",adapter)
        self.assertNotIn("journal.prepare(",bridge)
        self.assertNotIn("LocalSalePreparation(",bridge)

    def test_mutation_remains_unexposed(self):
        self.assertNotIn("@ReactMethod",SOURCE)
        self.assertNotIn("deleteDatabase(",SOURCE)
        self.assertIn("fun pendingFor(scope: Scope)",SOURCE)


if __name__ == "__main__":
    unittest.main()
