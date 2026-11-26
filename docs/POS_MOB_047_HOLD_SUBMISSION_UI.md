# POS-MOB-047 — gated durable HOLD submission UI

The OWNER recovery screen now has a complete, separately confirmed HOLD review request flow for an explicitly enabled Android debug build. Normal debug builds, release builds and iOS retain the read-only recovery panel. The native mutation package is registered only when both `BuildConfig.DEBUG` and `BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED` are true; every native mutation entry checks the same condition. The JS adapter also requires an Android development bundle, the native `submissionEnabled: true` constant and the complete journal interface. There is no on-device switch or memory fallback.

## Review and submission

1. Read an exact OPEN reconciliation case and evidence history under the current OWNER session and store.
2. Select the evidence and explicitly verify the preview. The existing preview verifier checks fresh ownership, empty scoped local journal, exact case metadata and immutable evidence fields.
3. Choose **Bu kanıt için inceleme talebi oluştur**, then separately confirm **Onayla ve talebi gönder**.
4. The coordinator snapshots the complete selected preview and re-verifies its case, provider kind, observation, observed/recorded timestamps, IDs and page. It cannot submit only an evidence ID while silently accepting a changed preview.
5. The native journal generates and commits the request UUID, then the coordinator reads back the exact scope and target. A fresh OWNER context is checked again before one POST using that UUID.
6. A successful POST receipt keeps the local obligation unresolved. The user must explicitly choose **Cihazdaki talebi sunucuda doğrula**. Only the exact authenticated GET for the persisted request, matching ownRequest and evidence, followed by fresh OWNER context, permits native OBSERVED metadata.

OBSERVED means the review request was found on the server. It does not approve a payment, close a sale, remove a financial hold, resolve a reconciliation case, or authorize another charge. The existing backend routes and strict client decoder remain authoritative; no new route is invented.

## Lifecycle and failure behavior

- One scoped coordinator and synchronous operation lock prevent duplicate taps and concurrent submit/recovery operations within the panel.
- The native journal independently rejects multiple unresolved requests per origin/actor/store and duplicate evidence, including across remounts.
- Scope/session change, background transition, unmount or preview replacement invalidates in-flight submission. A foreground return cannot revive the earlier confirmation.
- A request prepared before invalidation remains recoverable. No POST is sent after the generation changes; a request already dispatched is never retried automatically.
- Timeout, malformed result, missing native module, unreadable journal, failed persistence/readback or failed exact GET keep the result unverified. There is no local delete/reset action.
- Restart recovery uses the persisted IDs and a GET only. HTTP 404 or a foreign request never clears the journal. A new request whose first POST never reached the backend may require operator investigation; the app deliberately has no resend shortcut.
- Tokens remain in memory and are absent from native storage. No backend or provider credentials are embedded.

## Controlled build and verification

After installing the committed npm lockfile and Android prerequisites, create an opted-in debug test build with:

```sh
cd android
./gradlew :app:assembleDebug -PfacPosHoldReviewSubmission=true
```

Omitting the property leaves submission disabled. A release build stays disabled even when the property is supplied. Use an independently configured staging backend and provisioned OWNER session; this flag cannot enable a disabled server endpoint or grant authorization. Do not treat the build flag as production rollout approval.

Local verification for this change: TypeScript PASS, changed-code ESLint PASS, full Jest 140/140 PASS (25 suites), including 34 focused HOLD/parent-panel cases, and Python HOLD schema/bridge tests 7/7 PASS. GitHub Actions exact-head and Android compilation results must be recorded separately by the merging workflow. No physical device or live staging success is claimed here.

The device acceptance pass should cover process termination after prepare/before POST, after POST/before receipt and after exact GET; remount/sign-in into matching and foreign scopes; rapid background/resume; network loss; storage failure; and one request UUID across all observations. Real POS payment, printer and fiscal provider tests remain separate.
