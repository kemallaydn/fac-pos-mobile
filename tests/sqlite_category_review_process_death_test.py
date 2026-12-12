"""Host SQLite abrupt-process-exit checks using the exact native schema.

The child executes SQL, not Android/Kotlin or HTTP. No real register files.
"""
from contextlib import closing
from pathlib import Path
import json
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest
import uuid

SOURCE = (Path(__file__).resolve().parents[1] /
          'android/app/src/main/java/com/facposmobile/recovery/CategoryReviewSubmissionJournal.kt').read_text()
SCHEMA = [re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1)
          for name in ('CREATE_TABLE', 'ONE_PENDING', 'NO_REPLACE', 'OBSERVATION_ONLY', 'NO_DELETE')]
INSERT = 'INSERT INTO category_review_submission VALUES(?,?,?,?,?,?,?,?,?)'
OBSERVE = ("UPDATE category_review_submission SET state='OBSERVED' WHERE "
           "origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=? "
           "AND category_id=? AND expected_version=? AND decision=? AND request_id=? "
           "AND state='UNRESOLVED'")
CHILD = '''
import json, os, sqlite3, sys
path, sql, args, committed = json.loads(sys.argv[1])
db = sqlite3.connect(path, timeout=5, isolation_level=None)
db.execute('PRAGMA synchronous=FULL')
db.execute('BEGIN IMMEDIATE')
changed = db.execute(sql, args).rowcount
if changed != 1:
    raise RuntimeError('Expected exactly one changed row')
if committed:
    db.commit()
# Deliberately skip connection close, rollback and Python cleanup.
os._exit(73)
'''


def new_id():
    return str(uuid.uuid4())


class CategoryReviewProcessDeathTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.scope = ('a' * 64, new_id(), new_id(), new_id())
        self.target = (new_id(), 0, 'NEEDS_REVISION')
        self.request = new_id()
        self.identity = (*self.scope, *self.target, self.request)

    def database(self, mode):
        path = Path(self.tmp.name) / (mode + '.db')
        with closing(sqlite3.connect(path, timeout=5)) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode=' + mode).fetchone()[0], mode.lower())
            db.execute('PRAGMA synchronous=FULL')
            for statement in SCHEMA:
                db.execute(statement)
            db.commit()
        return path

    def crash_after_write(self, path, sql, args, committed):
        result = subprocess.run([sys.executable, '-c', CHILD,
                                 json.dumps([str(path), sql, args, committed])],
                                capture_output=True, text=True, timeout=10, check=False)
        self.assertEqual(result.returncode, 73, result.stderr)
        self.assertEqual(result.stderr, '')

    def rows(self, path):
        with closing(sqlite3.connect(path, timeout=5)) as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone(), ('ok',))
            return db.execute('SELECT * FROM category_review_submission').fetchall()

    def seed(self, path):
        with closing(sqlite3.connect(path, timeout=5)) as db:
            db.execute(INSERT, (*self.identity, 'UNRESOLVED'))
            db.commit()

    def test_committed_prepare_survives_abrupt_exit_and_blocks_replacement(self):
        for mode in ('DELETE', 'WAL'):
            with self.subTest(journal_mode=mode):
                path = self.database(mode)
                self.crash_after_write(path, INSERT, (*self.identity, 'UNRESOLVED'), True)
                self.assertEqual(self.rows(path), [(*self.identity, 'UNRESOLVED')])
                with closing(sqlite3.connect(path, timeout=5)) as db:
                    other_store = (*self.scope[:3], new_id())
                    with self.assertRaises(sqlite3.IntegrityError):
                        db.execute(INSERT, (*other_store, new_id(), 1, 'NEEDS_REVISION',
                                            new_id(), 'UNRESOLVED'))
                    db.rollback()
                self.assertEqual(self.rows(path), [(*self.identity, 'UNRESOLVED')])

    def test_uncommitted_prepare_leaves_no_durable_request(self):
        for mode in ('DELETE', 'WAL'):
            with self.subTest(journal_mode=mode):
                path = self.database(mode)
                self.crash_after_write(path, INSERT, (*self.identity, 'UNRESOLVED'), False)
                self.assertEqual(self.rows(path), [])
                # This checks transaction rollback only, not permission to retry a POST.
                self.seed(path)
                self.assertEqual(self.rows(path), [(*self.identity, 'UNRESOLVED')])

    def test_uncommitted_observation_preserves_original_obligation(self):
        for mode in ('DELETE', 'WAL'):
            with self.subTest(journal_mode=mode):
                path = self.database(mode)
                self.seed(path)
                self.crash_after_write(path, OBSERVE, self.identity, False)
                self.assertEqual(self.rows(path), [(*self.identity, 'UNRESOLVED')])
                with closing(sqlite3.connect(path, timeout=5)) as db:
                    self.assertEqual(db.execute(OBSERVE, (*self.identity[:-1], new_id())).rowcount, 0)
                    db.commit()
                self.assertEqual(self.rows(path), [(*self.identity, 'UNRESOLVED')])

    def test_committed_observation_survives_exit_without_reusing_version(self):
        for mode in ('DELETE', 'WAL'):
            with self.subTest(journal_mode=mode):
                path = self.database(mode)
                self.seed(path)
                self.crash_after_write(path, OBSERVE, self.identity, True)
                self.assertEqual(self.rows(path), [(*self.identity, 'OBSERVED')])
                with closing(sqlite3.connect(path, timeout=5)) as db:
                    self.assertEqual(db.execute(OBSERVE, self.identity).rowcount, 0)
                    with self.assertRaises(sqlite3.IntegrityError):
                        db.execute(INSERT, (*self.identity[:-1], new_id(), 'UNRESOLVED'))
                    db.rollback()
                    next_identity = (*self.scope, self.target[0], 1, self.target[2], new_id())
                    db.execute(INSERT, (*next_identity, 'UNRESOLVED'))
                    db.commit()
                self.assertCountEqual(self.rows(path), [(*self.identity, 'OBSERVED'),
                                                        (*next_identity, 'UNRESOLVED')])


if __name__ == '__main__':
    unittest.main()
