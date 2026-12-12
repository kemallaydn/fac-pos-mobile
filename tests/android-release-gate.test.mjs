import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');

test('production release variants are explicitly disabled until certified', () => {
  assert.match(gradle, /androidComponents\s*\{[\s\S]*?beforeVariants\(selector\(\)\.withBuildType\(["']release["']\)\)\s*\{\s*variantBuilder\s*->\s*variantBuilder\.enable\s*=\s*false/);
  const release = /\brelease\s*\{([\s\S]*?)\n\s*\}/.exec(gradle);
  assert.ok(release, 'Release block must remain declared');
  assert.doesNotMatch(release[1], /signingConfig\s+signingConfigs\.debug/);
});

test('automatic emulator-free debug build and debug HOLD default-off gate remain', () => {
  assert.match(gradle, /\bdebug\s*\{[\s\S]*?signingConfig\s+signingConfigs\.debug/);
  assert.match(gradle, /buildConfigField\s+["']boolean["'],\s*["']HOLD_REVIEW_SUBMISSION_ENABLED["'],\s*["']false["']/);
  const build = readFileSync(new URL('../.github/workflows/pos-mobile-android-verify.yml', import.meta.url), 'utf8');
  assert.match(build, /pull_request:/);
  assert.match(build, /push:/);
  assert.match(build, /scripts\/ci-android-debug\.sh/);
  assert.match(build, /Fail fast if Maven Central cannot resolve for native dependencies/);
  assert.match(build, /--connect-timeout 5 --max-time 15 --retry 2/);
  assert.doesNotMatch(build, /scripts\/ci-android-emulator\.py/);
});

test('native Gradle verification fails closed after a bounded period without skipping compile or lint', () => {
  const script = readFileSync(new URL('../scripts/ci-android-debug.sh', import.meta.url), 'utf8');
  assert.match(script, /subprocess\.Popen\(command, start_new_session=True\)/);
  assert.match(script, /process\.wait\(timeout=30 \* 60\)/);
  assert.match(script, /os\.killpg\(process\.pid, signum\)/);
  assert.match(script, /forward_signal\(signal\.SIGKILL\)/);
  assert.match(script, /':app:assembleDebug', ':app:lintDebug'/);
  assert.match(script, /apksigner["']? verify|apksigner" verify/);
  assert.doesNotMatch(script, /NODE_TLS_REJECT_UNAUTHORIZED=0|--offline|--exclude-task\s+lint/);
});

test('CI builds explicitly disable both optional review submission bridges', () => {
  for (const path of ['scripts/ci-android-debug.sh', 'scripts/ci-android-instrumentation.sh']) {
    const script = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    for (const flag of ['facPosHoldReviewSubmission', 'facPosCategoryReviewSubmission']) {
      assert.ok(script.includes('-P' + flag + '=false'), path + ': missing explicit default-off ' + flag);
      assert.ok(!script.includes('-P' + flag + '=true'), path + ': unexpected opt-in ' + flag);
    }
  }
  assert.match(gradle, /buildConfigField\s+["']boolean["'],\s*["']CATEGORY_REVIEW_SUBMISSION_ENABLED["'],\s*["']false["']/);
});
