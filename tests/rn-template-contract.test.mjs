import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

test('official RN 0.88.1 CLI-generated native app skeleton is present', () => {
  assert.equal(manifest.name, 'FacPosMobile');
  assert.equal(manifest.dependencies['react-native'], '0.88.1');
  assert.equal(manifest.devDependencies['@react-native-community/cli'], '20.2.0');
  assert.ok(existsSync(new URL('../android/app/build.gradle', import.meta.url)));
  assert.ok(existsSync(new URL('../android/gradle/wrapper/gradle-wrapper.properties', import.meta.url)));
  assert.ok(existsSync(new URL('../ios/FacPosMobile.xcodeproj/project.pbxproj', import.meta.url)));
});

test('package lockfile is portable and represents the manifest root', () => {
  assert.equal(lock.lockfileVersion, 3);
  assert.equal(lock.name, manifest.name);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[''].version, manifest.version);
  assert.deepEqual(lock.packages[''].dependencies, manifest.dependencies);
  assert.deepEqual(lock.packages[''].devDependencies, manifest.devDependencies);
  const entries = Object.keys(lock.packages);
  assert.ok(entries.length > 100);
  assert.ok(entries.every(k => k === '' || k.startsWith('node_modules/')));
  assert.ok(!JSON.stringify(lock).includes('/private/var/folders'));
});
