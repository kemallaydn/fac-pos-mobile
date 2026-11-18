# Agent development rules — FAC POS Mobile

Read README.md, PROJECT_CONTEXT.md, BUSINESS_RULES.md, API_CONTRACTS.md, ARCHITECTURE.md, IMPLEMENTATION_PLAN.md, PROJECT_STATUS.md before every substantial task.

Reference sources: read-only kemallaydn/mobile-sales-new (main @ 6e58d67e28e2383cfb5152a43b7ae5d874d92718), API provider fac-pos-backend.

1. Never rewrite, delete or push to the legacy repository; use it for mapping behavior and device SDK integration research only.
2. No Expo: use React Native community CLI and TypeScript. Generated Android/iOS skeleton must come from a verified CLI version. No manually fabricated build files.
3. Native POS integration must be isolated by vendor adapter; compatibility with modern RN/Android APIs requires hardware tests before declaring complete.
4. Never copy sensitive URL credentials, tokens, passwords, bank keys, Android signing keys or PII from the legacy repository.
5. Payment and sale states must be independent. Network timeout is an UNKNOWN/RECONCILIATION state, never implicit proof of failure or authorization to charge again.
6. Offline outbox records must be durable, idempotent and auditable. UI state is not a durable financial ledger.
7. Each PR has a task ID POS-MOB-### or POS-INT-###, a test or documented inability to test, and updated PROJECT_STATUS.md.
8. Preserve original workflows and edge cases by writing characterization tests before replacing old code. Capture screenshots of approved reference states, not production customer data.
9. Use tokens/components for UI; accessibility, tablet layout, large touch targets and terminal hardware input are mandatory.
10. No claim of working printer, barcode camera, POS, e-archive or payments until tested on supported device + backend.
11. Keep API DTOs in a versioned client layer and business state in separate domain modules; normalize legacy responses via adapters.
12. After meaningful work, update PROJECT_STATUS.md with PR/commit, verified tests, blockers, next tasks and source reference.
