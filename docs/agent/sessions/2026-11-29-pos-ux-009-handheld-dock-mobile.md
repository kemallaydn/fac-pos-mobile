# POS-UX-009 | Handheld market Kasa sticky unpriced dock | START

| Field | Verified session baseline |
| --- | --- |
| Session | 2026-11-29-pos-ux-009-handheld-dock-mobile |
| Agent | ChatGPT GitHub connector |
| State | STARTED |
| Date (Europe/Istanbul) | 2026-11-29 |
| Repo / branch | kemallaydn/fac-pos-mobile / `feat/pos-ux-009-handheld-unpriced-dock` |
| Mobile main | `62336046b3d17895678d46b6a9466bfba83227d5`, GitHub compared IDENTICAL with main |
| Backend main | `12497075e0dc86341c944021bdd1f64444a725fb`, IDENTICAL, not touched |
| Open PRs at START | 0 mobile / 0 backend (GitHub searches) |
| Open issues | Mobile search returned capped 100 (exact total unknown), backend 64 |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/206 (POS-UX-009); parent market #164, prior responsive #191, LEG-131 #154 |
| Source inspected | `PosAppShell.tsx`, `CashierWorkspace.tsx`, `CashierOverview.tsx`, source tests and market Kasa design briefs |
| Agent entrypoint | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> latest PR/issue comments |

## Objective

Build one always-visible, **unpriced and disabled** handheld checkout status dock inside PosAppShell but **outside** scrollable Kasa content, above phone navigation. Suppress the existing inline CashierOverview only for the AppShell handheld variant to prevent duplicated amount/payment status. Keep the direct workspace default rendering and tablet layout/tests untouched. Counts derive exclusively from the one existing basket; unverified scope masks stale quantities, SKU and descriptions.

Preserve prior test IDs, 56dp touch minimum, light/dark tokens, accessibility text. Never render a zero or currency amount, payable quote or enabled checkout. No new API, state store, backend, native scanner/terminal/scale/printer/PSP/fiscal SDK or financial action. Physical Android keyboard-focus, screen sizes, TalkBack, 200% font, IME overlap, real price/stock/payment tests NOT RUN.

## First actions

1. Add a small presentation-only CashierHandheldDock and optional default-preserving inline-summary composition flag; wire guarded phone-only rendering from PosAppShell. Do not change scope / basket reducer.
2. Add Jest and docs source/QA record, commit a checkpoint, open issue-linked PR.
3. Verify all required **exact-head** JS/TypeScript/Jest/ESLint and source contract GitHub CI SUCCESS before squash. Save final merge SHA or PAUSED_CI in this file/PR discussion; parent #164 and device/LEG gates stay OPEN.
