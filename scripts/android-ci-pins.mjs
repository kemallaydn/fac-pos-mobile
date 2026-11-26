import { readFileSync } from 'node:fs';

// Read the actual CLI-generated build, so a future SDK update cannot silently
// leave CI compiling against a different Android toolchain.
const source = readFileSync(new URL('../android/build.gradle', import.meta.url), 'utf8');
const pins = [
  ['compile_sdk', /\bcompileSdkVersion\s*=\s*(\d+)\b/g],
  ['build_tools', /\bbuildToolsVersion\s*=\s*"(\d+\.\d+\.\d+)"/g],
  ['ndk', /\bndkVersion\s*=\s*"(\d+\.\d+\.\d+)"/g],
];
for (const [name, pattern] of pins) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one generated Android pin: ${name}`);
  }
  process.stdout.write(`${name}=${matches[0][1]}\n`);
}
