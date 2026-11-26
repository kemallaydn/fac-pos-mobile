import { readFileSync } from 'node:fs';

// Read the actual CLI-generated build, so a future SDK update cannot silently
// leave CI compiling against a different Android toolchain.
const source = readFileSync(new URL('../android/build.gradle', import.meta.url), 'utf8');
const pins = [
  ['compile_sdk', /\bcompileSdkVersion\s*=\s*(\d+)\b/g],
  ['build_tools', /\bbuildToolsVersion\s*=\s*"(\d+\.\d+\.\d+)"/g],
  ['ndk', /\bndkVersion\s*=\s*"(\d+\.\d+\.\d+)"/g],
];
const resolved = {};
for (const [name, pattern] of pins) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one generated Android pin: ${name}`);
  }
  resolved[name] = matches[0][1];
  process.stdout.write(`${name}=${resolved[name]}\n`);
}
// Google's catalog publishes API 37's baseline as android-37.0. Keep Gradle's
// compileSdk=37; never silently substitute the higher 37.1 / 37.2 SDK packages.
const platform = resolved.compile_sdk === '37' ? '37.0' : resolved.compile_sdk;
process.stdout.write(`platform_sdk=${platform}\n`);
