# POS-ARCH-003 | Source-only identity basket row extraction

Source [issue #201](https://github.com/kemallaydn/fac-pos-mobile/issues/201), parent [market-first Kasa epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164). Existing [mobile architecture evolution](MOBILE_ARCHITECTURE_EVOLUTION.md) requires reducing the large CatalogPanel through bounded, regression-tested seams instead of a single rewrite.

## Delivery

- New `src/features/catalog/CatalogBasketLine.tsx` renders **one** already-scoped `CatalogDraftLine` as the original card and text, with quantity +/-/remove and the existing `QuantityEditor` including manual 1..999 numeric editing.
- The previous `basket-line-${barcode}`, `basket-plus-${barcode}`, `basket-minus-${barcode}`, `basket-remove-${barcode}`, and `basket-qty-*` stable test IDs, visual labels, row order, min 56dp targets, light/dark colors and quantity limits remain unchanged.
- One callback `onQuantity(barcode, quantity)` provided by `CatalogPanel` routes all edits back to the pre-existing controlled basket reducer. A row cannot create a new copy of the basket, start a sale, calculate a price, or authorize any financial operation.
- `CatalogPanel.tsx` keeps verified store/terminal selection, session and token handling, typed authenticated catalog lookup, scanner focus, duplicate Enter cancellation, scoped source `scopedLines`, search/sort, clear confirmation and saved draft restoration. Only view rendering of each existing `visibleLines` element moved.
- No new dependency, backend endpoint, native scanner SDK, persisted payment outbox, fiscal printing or vendor provider contract is introduced.

## Proof and remaining acceptance

| Area | Source regression / status |
| --- | --- |
| Stable line/control test IDs, description, stock + barcode metadata, a11y and 56dp themes | `__tests__/CatalogBasketLine.test.tsx` |
| Plus increment, minus decrement, remove passes zero, max 999 disables + | `__tests__/CatalogBasketLine.test.tsx` |
| Existing typed `QuantityEditor` edits only the line's barcode | `__tests__/CatalogBasketLine.test.tsx` |
| Existing scoped CatalogPanel and quick scanner/terminal guards | `__tests__/CatalogTerminalPicker.test.tsx`, other preexisting Jest suites |
| Basket history undo, clear, ownership, detached old session | `__tests__/PosBasketUndoShell.test.tsx`, existing App regression |
| TypeScript, ESLint, Jest, source HTTP contracts | Required GitHub Actions on **exact PR head**, record run IDs before merge |
| Real market tablet with 80+ lines, scrolling, TalkBack/200% font and external keyboard | **NOT RUN**, hardware and design acceptance separately open |
| PMS authoritative price/VAT/stock and PSP/fiscal device | **NOT RUN / NOT ENABLED**, no monetary claims |

Source merge is a narrowly scoped architecture milestone, **not** complete Kasa UX acceptance or legacy migration. Any line-performance optimization, virtualization, scan integration or custom multi-price identity awaits separate issue and real device evidence.
