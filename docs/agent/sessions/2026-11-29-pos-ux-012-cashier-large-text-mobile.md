# POS-UX-012 | Kasa recent items large text
State: STARTED / 2026-11-29 UTC
Repo: kemallaydn/fac-pos-mobile
Branch: feat/pos-ux-012-cashier-large-text
Mobile main: 05a9f90721cd575dfa56b60c1f6f6b324c83d32e
Backend main: 952ca9c99d7b0dae546d489c5cece2ad83a05ad5
Open mobile/backend PRs: 0/0 before branch. Refs: #160 and #164, remain OPEN.
Resumed after merged #227.

## Source and goal
CashierOverview currently renders authorized recent product description, barcode and quantity with numberOfLines=2, visually truncating large text. The prior #227 made TalkBack read a full label but did not fix visual truncation. Remove two-line limits, allow wrapping, keep latest-four, scope privacy, payment disabled, existing identifiers and product callbacks unchanged.
Frozen legacy #160 Settings/Tablet/index.js includes old settings/device actions, no verified modern accessibility or payment evidence. Never copy its native device actions.
Local Node/Android not run via GitHub API; physical 200% font, TalkBack, tablet/phone and scanner QA NOT RUN. No price, stock, VAT, finance, provider, SDK, backend or fiscal change.
NEXT: source and Jest regression, status+design notes, PR, exact HEAD JS/source-contract CI, merge only if both SUCCESS.

## DURING / PAUSED_CI (2026-11-29)

- Removed recent product visible two-line caps and allowed RN text wrapping. Added long-description light/dark, phone/tablet, price-closed and existing accessible-label Jest assertions. App business/financial code untouched. Updated status, plan, design note.
- Local npm/Android and physical TalkBack/200% font NOT RUN. Exact PR HEAD two CI workflows required. Refs #160/#164 remain OPEN.
