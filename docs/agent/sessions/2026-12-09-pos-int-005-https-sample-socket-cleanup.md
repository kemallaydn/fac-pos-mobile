# POS-INT-005 | HTTPS SAMPLE server socket cleanup

State: STARTED
Date: 2026-12-09 UTC
Agent: ChatGPT, connected GitHub tools (no local checkout)
Branch: fix/pos-int-005-https-sample-socket-cleanup-20261209
Observed mobile main: d97e52cba2559321b13eda346850793bf8128570
Observed backend main after PR #260: 4f025cbad053b70dd3f4f837a9eeea402f996369

## Baseline
- Mobile main source-contract workflow 48097532948 SUCCESS, JavaScript workflow 48097532878 FAILURE.
- TypeScript PASS, ESLint 0 errors, Jest 1539/1539 PASS.
- Failure: POS-INT-005 local HTTPS SAMPLE integration test parent spawnSync child ETIMEDOUT after first four trusted test cases, following an observed native fetch failure; source of stall not yet independently established.
- Target: ensure disposable local HTTPS SAMPLE server releases open connections in finally even following aborted requests, without bypassing strict TLS or changing production client/payment behavior.
- Physical Android, PSP/TMS/fiscal and provider staging NOT RUN. No production financial flags or API contract changes.

## Next
- Inspect/adjust the sample HTTPS test server's bounded socket teardown and preserve assertions.
- Publish test-only PR, require exact-head JavaScript and Source Contracts SUCCESS before merge.
- Record results and blockers in this file/PR.

## Implementation checkpoint
- Added per-connection Set lifecycle to local HTTPS SAMPLE server; force-destroy only locally accepted sockets before server close. Existing production client behavior, TLS verification, timeout assertions, request counts, and no-retry semantics unchanged.
- Commit: `143983a304c5deab94358733401c5962dc7cd9f1`.
- Exact branch-head CI NOT RUN at authoring; no local Node/macOS runtime available through GitHub connector.
- State: PAUSED_CI pending GitHub workflows. Root cause beyond retained local SAMPLE sockets remains a hypothesis until test results.
