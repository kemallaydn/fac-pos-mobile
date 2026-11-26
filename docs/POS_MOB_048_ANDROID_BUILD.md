# POS-MOB-048 — Android native build gate

## Problem

The official CLI-generated native project and recovery Kotlin modules had only
source/SQL checks. A JavaScript test pass cannot detect Kotlin/Gradle errors or
prove that a signed Android package can be produced. The generated app references
`android/app/debug.keystore`, while repository rules correctly exclude keystores.

## Implementation

`.github/workflows/pos-mobile-android-verify.yml` runs on pull requests, pushes to
`main` and manual dispatch. It uses the existing trusted Mac runner. The first
hosted Ubuntu attempt (run 45785483642) failed before runner allocation, with no
steps or job logs; it provides no native build result. The exact hosted admission
reason was not available through the connected API.

The native job checks for at least 10 GiB free disk before JDK/SDK/npm setup.
It reuses installed Homebrew Node 24 and a verified JDK 17 where present. An
existing Android SDK is reused only when the required platform, build tools,
NDK revision and CMake are already present; otherwise missing packages are
installed in `RUNNER_TOOL_CACHE/fac-pos-mobile/android-sdk`, owned by this CI.
That SDK cache is retained to avoid repeating large downloads.

The job uses a disposable Gradle cache under the runner temporary directory and
cleans generated npm/build/cache outputs after artifacts are uploaded. It never
deletes other projects or the user's global caches to create space. With one Mac
runner, CI jobs queue normally while development continues independently.

- Node 24, Temurin JDK 17 and actions fixed to reviewed commit SHAs.
- `scripts/android-ci-pins.mjs` extracts the single compile SDK, build-tools and
  NDK pins from the authentic `android/build.gradle`. It rejects ambiguous or
  missing declarations rather than silently selecting another toolchain.
- The Android job installs those SDK packages plus CMake 3.22.1, then installs
  JavaScript dependencies using the existing lockfile without lifecycle scripts.
- `scripts/ci-android-debug.sh` generates a disposable debug keystore only when
  the expected path is absent. It removes that key on success/failure and never
  reads release signing material.
- Gradle runs `:app:assembleDebug :app:lintDebug` with arm64-v8a and x86_64.
  The build compiles all source Kotlin modules, including dormant bridge classes;
  it does not register or enable them.
- `apksigner` verifies the APK. ZIP inspection checks application bytecode,
  manifest and both selected ABIs. The artifact carries the APK SHA-256 and
  exact compiled Git SHA (the merge-test commit for a pull request).

## Download and use

Open the successful **POS Mobile Android debug build** workflow run and download
`fac-pos-mobile-debug-<commit>`. Artifacts are retained for seven days. This is a
developer debug APK requiring Metro (`npm start`), not a production distribution.
Lint reports are a separate artifact, including when lint fails.

Each run has a fresh debug signing identity. Use a disposable emulator or a
dedicated test installation. Do not uninstall an app holding unresolved recovery
records merely to install a differently signed APK. Device deployment is explicit
and is not performed by this workflow.

## Verification boundary

Local checks: YAML parse, Bash syntax, and pin extraction from the actual Gradle
file. The initial real workflow result must be checked on the exact PR commit
before merging; it is pending at authoring time.

A successful run establishes native compilation, Android lint, package content
and signature verification only. It does not execute an emulator, prove SQLite
process-death recovery, certify POS SDKs, operate a payment device, exercise
authenticated staging or authorize production feature activation.

## Sources

- Existing official RN 0.88.1 / Community CLI 20.2.0 generated skeleton and
  `android/{build.gradle,gradle.properties,gradle/wrapper/gradle-wrapper.properties}`.
- [React Native environment setup](https://reactnative.dev/docs/set-up-your-environment)
  for JDK 17 and Android toolchain setup.
- [Android setup action](https://github.com/android-actions/setup-android)
  for SDK package installation.
- [GitHub artifact action](https://github.com/actions/upload-artifact)
  for bounded-retention workflow artifacts.
