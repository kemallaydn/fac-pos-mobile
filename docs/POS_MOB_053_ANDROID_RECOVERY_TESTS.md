# POS-MOB-053 — Real Android SQLite recovery tests

## Scope

The Python schema tests execute SQLite SQL on the CI host. These tests additionally
execute the actual Kotlin `SQLiteOpenHelper` implementations on Android, including
the platform corruption handler and schema migration transaction. They depend on
POS-MOB-048's Android build setup and POS-MOB-050's status-read outbox.

The workflow uses the existing Mac ARM64 runner and a disposable Android API 35
arm64-v8a emulator. It builds the app/test APKs before launching the emulator,
requires 12 GiB free space before dependencies, reuses verified SDK packages and
keeps the AVD under a unique runner temporary directory. AndroidX runner 1.7.0 and
JUnit extension 1.3.0 are pinned stable dependencies. The system image is
`system-images;android-35;google_apis;arm64-v8a`, revision 9. A complete installed
SDK/image may be reused; missing packages are installed only in the CI-owned SDK
cache, with Android preferences in the runner temporary directory.
Build-SDK and emulator-SDK selection are separate: APK compilation reuses the
verified SDK/NDK before emulator setup. If that SDK lacks an emulator image, only
the emulator tools/image are installed in the CI cache; the build toolchain is
not downloaded again and the personal SDK remains untouched.

## When this test runs

**Manual only.** The emulator/Android SQLite instrumentation workflow uses `workflow_dispatch` and does **not** run on a pull request or a push to `main`. Start it explicitly from GitHub Actions when Android process-death evidence is required and the Mac has adequate disk capacity. On-demand execution may need Android emulator/system-image downloads; never assume 12 GiB of free space is sufficient for first-time installation.

Normal PR checks remain enabled independently: TypeScript, ESLint, Jest, Node/API source contracts, Python/SQLite source contracts, plus Android APK compilation, lint, signing and ABI verification when the native build inputs change. **The Android APK build uses no emulator.** GitHub Actions artifact quota can prevent publishing the APK even if compilation succeeds; check the build job result and publication notice separately.

Skipping emulator instrumentation means **Android process-death durability is not verified** by the ordinary PR gates. It does not claim production readiness; physical POS device/vendor SDK, printer, staging and fiscal acceptance remain separate and are the user's responsibility.

## Native coverage

| Scenario | Expected behavior |
| --- | --- |
| HOLD preparation, close and reopen | Exact request UUID, target and scope survive |
| Two independent helper instances prepare concurrently | Exactly one unresolved request commits |
| Wrong actor/evidence observation | Original obligation remains unresolved |
| Observation followed by repeat evidence | No duplicate preparation or history deletion |
| Sale PREPARED → DISPATCHING → UNKNOWN | State and identity survive reopening; reset and foreign scope fail |
| Archived V1 journal migration | Original unbound obligation survives V2 upgrade and cannot be adopted |
| Negative decision observation | Only the exact scoped request changes once; terminal result is immutable |
| Corrupt native database | Read fails and the recovery file remains present and unchanged |
| Status-read outbox lease | Durable exclusive lease, exact CAS, idempotent enqueue and immutable audit history |
| Expired status-read leases | Delayed backoff, maximum five attempts, then manual review |

`sale-journal-v1.json` is a fixed historical fixture of the V1 table and triggers
from mobile main `0f0a20b527865e51395278ce22fab839bb30fc10`. It is not regenerated
during test execution, so future schema edits must still migrate the old schema.

## Actual process-death check

The writer invocation prepares HOLD, sale, negative-decision and leased outbox
records, fsyncs a synthetic expected-identity marker, emits a readiness marker,
then kills its Android process **without closing the journals**. The shell accepts
only that expected post-marker process crash. A crash before preparation, a normal
exit, no test results or any assertion failure fails CI.

A second instrumentation invocation verifies that it has a different process ID
and reads all four original identities/states. This gives an actual Android
process-death result when the workflow passes, rather than a mocked JavaScript
restart or merely closing a helper in the same process.

## Isolation

The test-only context prefixes a strict allowlist of database names and overrides
both database-opening methods plus application context. Native constructors never
receive the real register database path. Cleanup only removes those prefixed test
files. Process-death tests require an explicit instrumentation argument; ordinary
IDE test runs skip them.

`scripts/ci-android-emulator.py` uses the SDK CLI directly. It preserves `HOME`,
creates unique temporary Android preference/AVD directories and a UUID-based AVD
name, then selects a free even console/ADB port pair. Boot is limited to 300
seconds and tests to 600 seconds. The launcher and test shell both verify the
exact expected AVD name, selected serial and `ro.kernel.qemu=1` before installing
APKs. A port race fails safely if another AVD wins. Teardown signals only the
process groups it started and removes only its own temporary directory; it never
kills an emulator by a global serial, kills the shared ADB server, clears app
storage or targets a physical POS device.

The generic emulator action is intentionally absent: its reviewed version
overrode `ANDROID_AVD_HOME`, which would have created a persistent user AVD.

## Evidence and limits

Local authoring checks cover workflow YAML, embedded Bash/Python and the fixed V1
fixture. Host-only fault injection passed eight harness cases: success accepted;
native failure, pre-readiness crash, normal writer exit, empty reader result,
foreign AVD, non-qemu target and missing run identity rejected. The last three
were rejected before installation. Additional host checks confirmed that an
occupied emulator port is excluded and teardown leaves unrelated processes
alive. These checks verify orchestration boundaries, not Android execution.
Native compile/emulator execution is pending the exact PR CI run at authoring.
Expected successful tests: eight native cases and one new-process readback, plus
one deliberately killed writer invocation. Raw instrumentation reports are stored
as workflow artifacts for seven days when GitHub artifact publication succeeds.
An upload failure is reported explicitly and does not suppress a native test
failure. Raw instrumentation output and failed emulator startup output also
remain in the job log when artifact storage is unavailable.

An emulator result does not establish physical device power-loss behavior,
manufacturer SDK compatibility, printer/scanner acceptance, authenticated staging,
banking outcome or fiscal compliance. Those remain separate acceptance work.

## Primary sources

- [AndroidX Test stable versions](https://developer.android.com/jetpack/androidx/releases/test)
- [Android SDK environment variables](https://developer.android.com/tools/variables)
- [Android emulator command line](https://developer.android.com/studio/run/emulator-commandline)
- [AVD manager](https://developer.android.com/tools/avdmanager)
- [Google system-image catalog](https://dl.google.com/android/repository/sys-img/google_apis/sys-img2-3.xml)
- The native journal implementations in `android/app/src/main/java/com/facposmobile/recovery/`.
