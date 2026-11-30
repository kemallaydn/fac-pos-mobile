# POS-UX-024 | Basket clear stale callback safety

State: STARTED 2026-11-30T10:05:52.361Z; GitHub connector; Issue #245; branch `fix/pos-ux-024-basket-clear-intent` at mobile main `d7c00787a45ee2575c2860f87a11b30d83a2bca3`; backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; open PRs mobile 0 at start. Previous merged PR #244 is current main, post-merge JavaScript and Source Contracts checks both SUCCESS.

Source: `src/features/catalog/CatalogPanel.tsx` clear action uses boolean `confirmClear` and stringified basket fingerprint. Older rendered confirmation can clear an identical basket after a canceled/reopened intent; old Cancel can dismiss newer intent. Address only the local identity-only basket UX: unique per-confirmation token, exact-current fingerprint and scoped auth guard, synchronous one-use clearing, Jest stale/double interaction plus status. No change to price/payment/tax/stock/terminal/native hardware. Local Jest/TS/ESLint NOT RUN; GitHub exact-head CI required. Android/scanner/TalkBack/%200 font/provider/staging acceptance NOT RUN.

## DURING 2026-11-30T10:06:51.691Z
- Source commit `a7bab705bcbc832f40d4c58883a74bfb95e3d19f`: replace fingerprint-only confirm with unique intent + ref guards; current session/merchant/store and latest lines rechecked.
- Jest commit `bbd1bd0eae2f6eb29c5aaa3df13fb057b4b739a7`: stale accept/cancel after cancel/reopen with identical basket, initial and final double press, line-change invalidation, light/dark.
- Status commit `56a0c9f3e0babe29f12d969f9f4536946fcc5565`. Local Jest, TS, ESLint NOT RUN in connector, must rely on exact PR-head GitHub CI. Physical hardware/staging NOT RUN. Next: PR + verify required workflows.
