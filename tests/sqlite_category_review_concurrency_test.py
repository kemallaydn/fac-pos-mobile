"""Exercise the exact Kotlin journal SQL on independent SQLite connections.

This is a host-side database test, not Android instrumentation or HTTP evidence.
"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
import re
import sqlite3
import tempfile
import threading
import unittest
import uuid

SOURCE = (Path(__file__).resolve().parents[1] /
          'android/app/src/main/java/com/facposmobile/recovery/CategoryReviewSubmissionJournal.kt').read_text()
NAMES = ('CREATE_TABLE', 'ONE_PENDING', 'NO_REPLACE', 'OBSERVATION_ONLY', 'NO_DELETE')
SCHEMA = [re.search(r'const val ' + name + r' = """(.*?)"""', SOURCE, re.S).group(1)
          for name in NAMES]
SCOPE = 'origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=?'
CAS = (SCOPE + ' AND category_id=? AND expected_version=? AND decision=? '
       "AND request_id=? AND state='UNRESOLVED'")


def new_id():
    return str(uuid.uuid4())


class CategoryReviewConcurrencyTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.scope = ('a' * 64, new_id(), new_id(), new_id())
        self.target = (new_id(), 0, 'NEEDS_REVISION')

    def database(self, path):
        with closing(sqlite3.connect(path, timeout=5)) as db:
            db.execute('PRAGMA synchronous=FULL')
            for sql in SCHEMA:
                db.execute(sql)
            db.commit()

    def compete(self, path, first, second):
        ready = threading.Barrier(2, timeout=5)

        def worker(action):
            with closing(sqlite3.connect(path, timeout=5, isolation_level=None)) as db:
                db.execute('PRAGMA synchronous=FULL')
                db.execute('SELECT count(*) FROM category_review_submission').fetchone()
                ready.wait()
                # The native journal starts a write transaction before mutation.
                # Do not hide unexpected lock/IO errors or retry the operation.
                db.execute('BEGIN IMMEDIATE')
                try:
                    result = action(db)
                    db.commit()
                    return result
                except sqlite3.IntegrityError:
                    db.rollback()
                    return None
                except BaseException:
                    db.rollback()
                    raise

        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(worker, action) for action in (first, second)]
            return [future.result(timeout=12) for future in futures]

    @staticmethod
    def insert(db, scope, target, request):
        db.execute('INSERT INTO category_review_submission VALUES(?,?,?,?,?,?,?,?,?)',
                   (*scope, *target, request, 'UNRESOLVED'))
        return request

    @staticmethod
    def observe(db, scope, target, request):
        return db.execute("UPDATE category_review_submission SET state='OBSERVED' WHERE " + CAS,
                          (*scope, *target, request)).rowcount

    @staticmethod
    def rows(path):
        with closing(sqlite3.connect(path, timeout=5)) as db:
            return db.execute('SELECT * FROM category_review_submission').fetchall()

    def admission_race(self, other_scope, other_target, expected_winners):
        for i in range(20):
            with self.subTest(iteration=i):
                path = Path(self.tmp.name) / ('admission_%d.db' % i)
                self.database(path)
                requests = (new_id(), new_id())
                results = self.compete(path,
                    lambda db: self.insert(db, self.scope, self.target, requests[0]),
                    lambda db: self.insert(db, other_scope, other_target, requests[1]))
                winners = {result for result in results if result is not None}
                self.assertEqual(len(winners), expected_winners)
                rows = self.rows(path)
                self.assertEqual(len(rows), expected_winners)
                self.assertEqual({row[7] for row in rows}, winners)
                for row in rows:
                    self.assertEqual(row[8], 'UNRESOLVED')
                    index = requests.index(row[7])
                    self.assertEqual(row[:7], (*(self.scope, other_scope)[index],
                                               *(self.target, other_target)[index]))

    def test_same_scope_two_writers_only_one_request(self):
        self.admission_race(self.scope, self.target, 1)

    def test_cross_store_and_category_one_pending_per_actor(self):
        self.admission_race((*self.scope[:3], new_id()), (new_id(), 1, 'NEEDS_REVISION'), 1)

    def test_independent_actors_each_keep_their_request(self):
        self.admission_race((self.scope[0], new_id(), *self.scope[2:]), self.target, 2)

    def test_exact_observation_only_one_winner(self):
        for i in range(20):
            with self.subTest(iteration=i):
                path = Path(self.tmp.name) / ('observe_%d.db' % i)
                self.database(path)
                request = new_id()
                with closing(sqlite3.connect(path)) as db:
                    self.insert(db, self.scope, self.target, request)
                    db.commit()
                results = self.compete(path,
                    lambda db: self.observe(db, self.scope, self.target, request),
                    lambda db: self.observe(db, self.scope, self.target, request))
                self.assertEqual(sorted(results), [0, 1])
                self.assertEqual(self.rows(path), [(*self.scope, *self.target, request, 'OBSERVED')])

    def test_observation_races_next_version_without_losing_original(self):
        next_target = (self.target[0], 1, 'NEEDS_REVISION')
        for i in range(20):
            with self.subTest(iteration=i):
                path = Path(self.tmp.name) / ('transition_%d.db' % i)
                self.database(path)
                request, next_request = new_id(), new_id()
                with closing(sqlite3.connect(path)) as db:
                    self.insert(db, self.scope, self.target, request)
                    db.commit()
                observed, admitted = self.compete(path,
                    lambda db: self.observe(db, self.scope, self.target, request),
                    lambda db: self.insert(db, self.scope, next_target, next_request))
                self.assertEqual(observed, 1)
                self.assertIn(admitted, (None, next_request))
                expected = [(*self.scope, *self.target, request, 'OBSERVED')]
                if admitted is not None:
                    expected.append((*self.scope, *next_target, next_request, 'UNRESOLVED'))
                self.assertCountEqual(self.rows(path), expected)


if __name__ == '__main__':
    unittest.main()
