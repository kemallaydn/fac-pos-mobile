"""V3 SQL extracted directly from the native journal. Not Android instrumentation."""
import unittest
import uuid
import sqlite_sale_recovery_v2_test as v2
from sqlite_sale_recovery_v2_test import sql

V3 = ("CREATE_HOLD_ARCHIVE", "HOLD_ARCHIVE_EXACT_SOURCE",
      "HOLD_ARCHIVE_NO_UPDATE", "HOLD_ARCHIVE_NO_DELETE")


class SaleJournalV3Test(unittest.TestCase):
    setUp = v2.SaleJournalV2Test.setUp
    tearDown = v2.SaleJournalV2Test.tearDown
    migrate = v2.SaleJournalV2Test.migrate
    insert_bound = v2.SaleJournalV2Test.insert_bound
    reopen = v2.SaleJournalV2Test.reopen
    row = v2.SaleJournalV2Test.row
    reject = v2.SaleJournalV2Test.reject
    transition = v2.SaleJournalV2Test.transition

    def migrate_archive(self):
        with self.db:
            for name in V3:
                self.db.execute(sql(name))

    def archive_values(self):
        return (self.ids[0], self.origin, self.actor, *self.ids[1:], "UNKNOWN")

    def insert_archive(self):
        self.db.execute("INSERT INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)",
                        self.archive_values())
        self.db.commit()

    def test_archive_exact_unknown_retains_original_and_blocks_next_sale(self):
        self.migrate()
        self.insert_bound(self.origin, self.actor)
        self.migrate_archive()
        self.reject("INSERT INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)", self.archive_values())
        self.transition(self.origin, self.actor, self.ids[2], "PREPARED", "DISPATCHING")
        self.reject("INSERT INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)", self.archive_values())
        self.transition(self.origin, self.actor, self.ids[2], "DISPATCHING", "UNKNOWN")
        original = self.row()
        for index, value in [(0, str(uuid.uuid4())), (1, "b"*64),
                             (2, str(uuid.uuid4())), (3, str(uuid.uuid4())),
                             (4, str(uuid.uuid4())), (5, str(uuid.uuid4())), (6, "PREPARED")]:
            wrong = list(self.archive_values())
            wrong[index] = value
            self.reject("INSERT INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)", wrong)
        self.insert_archive()
        self.reopen()
        self.assertEqual(original, self.row())
        self.assertEqual(self.archive_values(), self.db.execute("SELECT * FROM local_sale_hold_archive").fetchone())
        self.reject("INSERT OR REPLACE INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)", self.archive_values())
        self.reject("UPDATE local_sale_hold_archive SET state='UNKNOWN'")
        self.reject("DELETE FROM local_sale_hold_archive")
        self.reject("DELETE FROM local_sale_recovery")
        self.reject("INSERT OR REPLACE INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED',?,?)",
                    (str(uuid.uuid4()), *self.ids[1:], self.origin, self.actor))
        self.assertEqual(original, self.row())

    def test_unbound_legacy_unknown_survives_but_cannot_be_archived(self):
        self.db.execute("INSERT INTO local_sale_recovery VALUES(1,?,?,?,?,'PREPARED')", self.ids)
        self.db.execute("UPDATE local_sale_recovery SET state='DISPATCHING'")
        self.db.execute("UPDATE local_sale_recovery SET state='UNKNOWN'")
        self.db.commit()
        self.migrate()
        self.migrate_archive()
        self.reopen()
        self.reject("INSERT INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)", self.archive_values())
        self.assertEqual((1,*self.ids,"UNKNOWN",None,None),self.row())
        self.assertEqual(0,self.db.execute("SELECT count(*) FROM local_sale_hold_archive").fetchone()[0])

    def test_archive_insert_rollback_preserves_block(self):
        self.migrate()
        self.migrate_archive()
        self.insert_bound(self.origin,self.actor)
        self.transition(self.origin,self.actor,self.ids[2],"PREPARED","DISPATCHING")
        self.transition(self.origin,self.actor,self.ids[2],"DISPATCHING","UNKNOWN")
        self.db.execute("INSERT INTO local_sale_hold_archive VALUES(?,?,?,?,?,?,?)", self.archive_values())
        self.db.rollback()
        self.reopen()
        self.assertEqual("UNKNOWN",self.row()[5])
        self.assertEqual(0,self.db.execute("SELECT count(*) FROM local_sale_hold_archive").fetchone()[0])


if __name__ == "__main__":
    unittest.main()
