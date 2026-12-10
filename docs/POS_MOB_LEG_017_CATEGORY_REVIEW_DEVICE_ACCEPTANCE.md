# LEG-017 #81 | Category review Android acceptance (not executed)

## Preconditions

Only after backend #288 and mobile #396/#397/#398 plus the runtime composition PR have merged after exact-head CI. Use the same verified mobile commit for the APK and Metro bundle, a dedicated non-production device/emulator and isolated staging merchant/store/OWNER accounts (one proposal author, one independent OWNER). Obtain separate staging authorization and verify the backend contract and both default-OFF category proposal/review flags in that isolated environment. Do not change production settings. Never use a real register's data, clear app storage, uninstall a register app, expose credentials, or bypass the authentication/authorization gate. Do not enable HOLD, payment, sale, fiscal, price, inventory or release flags. Review observations are not approvals.

The ordinary Android debug CI compiles/lints/packages the default-OFF APK, not the opt-in UI or the Android instrumentation suite. Isolated JVM/Node/SQLite results are useful but not physical-device evidence.

## Build and test commands (operator runs on the isolated device)

From the checked-out verified mobile commit, install the locked JS dependencies with `npm ci`, configure the documented JDK/SDK/NDK pins and confirm the intended isolated ADB device is the only target. Record the commit, device model/API, build command and artifact hashes. Run ordinary debug first, with the category review property explicitly false:

```sh
cd android
./gradlew :app:assembleDebug :app:lintDebug -PfacPosCategoryReviewSubmission=false
```

Ordinary debug must not expose the category submission or recovery operator panel, even for an OWNER. For the separate authorized staging acceptance only, build the opt-in debug APK and the instrumentation APK:

```sh
./gradlew :app:assembleDebug :app:assembleDebugAndroidTest :app:lintDebug -PfacPosCategoryReviewSubmission=true
./gradlew :app:connectedDebugAndroidTest -PfacPosCategoryReviewSubmission=true '-Pandroid.testInstrumentationRunnerArguments.class=com.facposmobile.recovery.CategoryReviewJournalInstrumentedTest,com.facposmobile.recovery.CategoryReviewJournalConcurrencyInstrumentedTest'
```

Expected: the three existing native adapter instrumentation cases and the three new concurrency cases pass on the actual Android SQLite implementation, with independent helper connections and test-only pos_test_* filenames. A database-locked error, deadlock, double preparation, wrong-scope observation or unexpected failure is NOT a pass. Save the Gradle/JUnit reports. The concurrency cases use separate connections in one process; they do not prove process-death recovery.

Use the existing React Native CLI Metro workflow on the same source revision for interactive debug UI; a debug APK alone does not prove the JS bundle is running. Build/install only on the isolated test target. Do not publish the opt-in debug artifact or infer release eligibility from it.

## Interactive test matrix (all unexecuted)

| Case | Expected observable result |
| --- | --- |
| Default debug / module missing / MANAGER / wrong store | No review operator controls; no local intent or review HTTP mutation. |
| Opt-in debug independent OWNER, selected unverified category | Manual readiness returns exact scope/version; choose a review-only decision, explicitly confirm, send once. No implicit request on mount. |
| Proposal author / revoked role / stale version | Denial before durable preparation or POST. Existing unknown intents remain preserved. |
| Repeated press or competing native connection | At most one pending intent per origin/actor/merchant across stores; at most one server review for the selected version. |
| Server commits POST, response intentionally lost in staging | Unknown local intent remains; no resend or replacement ID. With staging-only fault injection, verify the original exact request receipt and the single audit event. |
| Process death after durable preparation / after uncertain POST | On isolated device, force-stop and reopen without clearing storage. Sign in as original actor/store; a new submit cannot replace an unresolved request. Exact manual GET recovery only. |
| Receipt missing, wrong request, other actor/store or unavailable network | Never mark observed, erase or recreate the obligation. Return to original scope before verifying. A 404 does not prove POST failure. |
| Exact original receipt observed | Local state changes to OBSERVED only after scoped GET, current authorization and exact matching version+1/decision. Later version requires new explicit preview/decision/confirmation. |
| Background/resume, logout, role/store/category switch | Old callbacks and delayed responses cannot update new session or dispatch. |
| Phone/tablet, light/dark, large text/TalkBack | Decisions and unverified state remain clear; recovery is separately reachable. |

Record sanitized request IDs, expected/actual status and event counts from authorized staging evidence, no bearer or customer data. Keep evidence for each case and record FAIL / BLOCKED / PASS independently. #81 remains open until the required acceptance is explicitly reviewed; no published category, price, stock, payment, fiscal or production authority is granted.
