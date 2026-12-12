import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('heavy Android SQLite emulator is manual-only, never a PR/main gate', () => {
  const workflow = read('.github/workflows/pos-mobile-android-instrumentation.yml');
  assert.match(workflow, /^on:\r?\n  workflow_dispatch:\s*$/m);
  assert.doesNotMatch(workflow, /^  (?:pull_request|pull_request_target|push|schedule|workflow_run):/m);
  assert.match(workflow, /python3 scripts\/ci-android-emulator\.py/);
  assert.match(workflow, /runs-on: \[self-hosted, macOS, ARM64, fac-pos-mobile\]/);
});

test('Android APK build remains automatic and emulator-free', () => {
  const workflow = read('.github/workflows/pos-mobile-android-verify.yml');
  assert.match(workflow, /^  pull_request:/m);
  assert.match(workflow, /^  push:/m);
  assert.match(workflow, /scripts\/ci-android-debug\.sh/);
  assert.doesNotMatch(workflow, /scripts\/ci-android-emulator\.py|system-images;android-35;google_apis/);
});

test('JavaScript and SQLite source checks still run for PR and main', () => {
  for (const path of ['.github/workflows/pos-mobile-javascript-verify.yml',
                       '.github/workflows/pos-mobile-source-contracts.yml']) {
    const workflow = read(path);
    assert.match(workflow, /^  pull_request:/m);
    assert.match(workflow, /^  push:/m);
  }
});

test('manual isolated emulator runs both native category journal suites with exact pass counts', () => {
  const script = read('scripts/ci-android-instrumentation.sh');
  assert.match(script, /run_suite com\.facposmobile\.recovery\.CategoryReviewJournalInstrumentedTest "\$report_dir\/category-review\.txt" 3/);
  assert.match(script, /run_suite com\.facposmobile\.recovery\.CategoryReviewJournalConcurrencyInstrumentedTest "\$report_dir\/category-review-concurrency\.txt" 3/);
  assert.ok(script.includes('passed == int(sys.argv[2])'));
  assert.ok(script.includes('Skipped or assumption-failed test'));
  assert.ok(script.includes('python3 scripts/check-android-instrumentation-report.py'));
  assert.ok(script.includes('test "$#" -eq "$expected_passes"'));
  const nativeTests = read('android/app/src/androidTest/java/com/facposmobile/recovery/CategoryReviewJournalInstrumentedTest.kt');
  assert.equal((nativeTests.match(/@Test fun /g) || []).length, 3);
  const concurrencyTests = read('android/app/src/androidTest/java/com/facposmobile/recovery/CategoryReviewJournalConcurrencyInstrumentedTest.kt');
  assert.equal((concurrencyTests.match(/@Test fun /g) || []).length, 3);
  for (const suite of [nativeTests, concurrencyTests]) {
    for (const match of suite.matchAll(/@Test fun (\w+)\(/g)) {
      assert.ok(script.includes(match[1]), 'Missing native test: ' + match[1]);
    }
  }
});

test('process-death writer persists category intent before readiness and reader checks the original obligation', () => {
  const source = read('android/app/src/androidTest/java/com/facposmobile/recovery/RecoveryProcessDeathTest.kt');
  const boundary = source.indexOf('class RecoveryProcessDeathReaderTest');
  assert.ok(boundary > 0);
  const writer = source.slice(0, boundary);
  const reader = source.slice(boundary);
  const prepare = writer.indexOf('categoryJournal.prepare(categoryScope, categoryTarget)');
  const sync = writer.indexOf('stream.fd.sync()');
  const ready = writer.indexOf('instrumentation.sendStatus(2,');
  const kill = writer.indexOf('Process.killProcess(Process.myPid())');
  assert.ok(prepare >= 0 && prepare < sync && sync < ready && ready < kill);
  assert.doesNotMatch(writer, /categoryJournal\.close\s*\(/);
  for (const [key, getter, field] of [
    ['categoryRequest', 'getString', 'requestId'],
    ['categoryId', 'getString', 'target.category'],
    ['categoryVersion', 'getLong', 'target.expectedVersion'],
    ['categoryDecision', 'getString', 'target.decision.name'],
  ]) {
    const marker = writer.indexOf('put("' + key + '",');
    assert.ok(prepare < marker && marker < sync, key);
    assert.ok(reader.includes('expected.' + getter + '("' + key + '")'), key);
    assert.ok(reader.includes('pending.' + field), field);
  }
  assert.ok(reader.includes('assertEquals(categoryTarget, pending.target)'));
  assert.ok(reader.includes('journal.pending(categoryScope.copy(store ='));
  assert.ok(reader.includes('journal.pending(categoryScope.copy(actor ='));
  assert.match(reader, /assertThrows\(SQLiteException::class\.java\)\s*\{\s*journal\.prepare\(categoryScope, categoryTarget\)/);
  assert.ok(reader.includes('assertEquals(pending, journal.pending(categoryScope))'));
});


test('every native recovery test is registered exactly once in the isolated emulator runner', () => {
  const directory = 'android/app/src/androidTest/java/com/facposmobile/recovery/';
  const native = new Map();
  for (const file of readdirSync(new URL('../' + directory, import.meta.url))) {
    if (!file.endsWith('.kt')) continue;
    const source = read(directory + file);
    // All current recovery suites are top-level Kotlin classes. Fail closed if
    // a new annotation format or nested test makes this manifest incomplete.
    const classes = [...source.matchAll(/^class\s+(\w+)/gm)];
    let discovered = 0;
    for (const [index, match] of classes.entries()) {
      const body = source.slice(match.index, classes[index + 1]?.index ?? source.length);
      const methods = [...body.matchAll(/@Test\s+fun\s+(\w+)\s*\(/g)].map(item => item[1]);
      if (!methods.length) continue;
      discovered += methods.length;
      assert.equal(new Set(methods).size, methods.length, 'Duplicate native method: ' + match[1]);
      assert.ok(!native.has(match[1]), 'Duplicate native suite: ' + match[1]);
      native.set(match[1], methods.sort());
    }
    assert.equal(discovered, [...source.matchAll(/@Test\b/g)].length, 'Unrecognized test declaration in ' + file);
  }
  const writer = 'RecoveryProcessDeathWriterTest';
  assert.deepEqual(native.get(writer), ['commitAllJournalsThenKillWithoutClosingThem']);
  native.delete(writer);
  const script = read('scripts/ci-android-instrumentation.sh').replace(/\\\r?\n/g, ' ');
  assert.equal([...script.matchAll(/-e class com\.facposmobile\.recovery\.RecoveryProcessDeathWriterTest(?=\s)/g)].length, 1);
  const registered = new Map();
  for (const line of script.split(/\r?\n/).filter(item => /^run_suite\s/.test(item))) {
    const match = /^run_suite\s+com\.facposmobile\.recovery\.(\w+)\s+"\$report_dir\/[^"\r\n]+"\s+(\d+)\s+(.+?)\s*$/.exec(line);
    assert.ok(match, 'Unrecognized native suite registration: ' + line);
    const [, suite, count, argumentsText] = match;
    const methods = argumentsText.trim().split(/\s+/);
    assert.ok(methods.every(method => /^\w+$/.test(method)), 'Invalid native method in ' + suite);
    assert.equal(methods.length, Number(count), 'Incorrect count in ' + suite);
    assert.equal(new Set(methods).size, methods.length, 'Duplicate registered method in ' + suite);
    assert.ok(!registered.has(suite), 'Duplicate suite registration: ' + suite);
    registered.set(suite, methods.sort());
  }
  assert.deepEqual(registered, native, 'Native source and emulator test manifest diverged');
});
