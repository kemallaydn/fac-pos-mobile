import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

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
