# POS-UX-012 | Kasa recent items visible large text

Refs mobile LEG-137 #160 and market-first Kasa #164. Partial source UI readability only; not physical design acceptance.

## Gap

CashierOverview recent item description and barcode/quantity text use two-line numberOfLines limits. PR #227 made their screen-reader label complete but visually truncated strings remain at high system font scale. The source-only change removes those limits and allows dynamic row height and shrinking/wrapping inside the existing responsive card. Exactly the same authorized recent item identities and latest-four order remain; no new category, sale, quote or provider API.

## Proof and exclusions

React/Jest source assertions cover long product identity and barcode without artificial line caps in phone recent-only and tablet full layout, light/dark palette, scoped access, original screen-reader label and disabled financial controls. Required exact-head TypeScript, ESLint, Jest, HTTPS, source contracts CI. Real Android screen render at 200% font, screen height/scroll, 360–1280dp breakpoints and TalkBack device screenshots NOT RUN. No payment/price/tax/provider/fiscal/device changes; issues #160/#164 remain OPEN.
