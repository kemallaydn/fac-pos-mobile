# POS-ARCH-002 | Safe Catalog scanner input extraction

Refs [issue #197](https://github.com/kemallaydn/fac-pos-mobile/issues/197), parent [market Kasa UX epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164), existing source characterization [POS-MOB-014 rapid scanner focus](../POS_MOB_014_RAPID_SCANNER_FOCUS.md) and [POS-MOB-007 rapid scan](../POS_MOB_007_RAPID_SCAN.md). LEG-010 [#78](https://github.com/kemallaydn/fac-pos-mobile/issues/78) and LEG-134 [#157](https://github.com/kemallaydn/fac-pos-mobile/issues/157) remain **open** for hardware-supported acceptance.

## Why

`CatalogPanel.tsx` currently mixes a keyboard-wedge barcode input with authenticated store/terminal selection, asynchronous GET guards and identity-only basket mutations. The target architecture extracts a **presentational native input and pure focus predicate** without rewriting these protected application responsibilities.

## Source changes

- `src/features/catalog/CatalogBarcodeInput.tsx` wraps the existing RN `TextInput`, forwarding its native `ref` for parent-controlled `.focus()`, keeping exactly one native `catalog-barcode-input` testID. No new npm or Android dependency.
- Visible/behavior contracts are byte-for-byte: accessible `Ürün barkodu`, barcode placeholder, 64-character max, `submitBehavior="submit"` (keep focus after keyboard Enter), `returnKeyType="done"`, `autoCapitalize="none"`, `autoCorrect={false}`, controlled value/change and 56dp minimum with the same light/dark semantic palette.
- `src/features/catalog/catalogScannerFocusModel.ts` exposes `shouldFocusCatalogBarcode` as a pure restatement of the current `quickScan && validSession && verifiedStore && eligibleTerminals.some(id === selectedId)` rule. It has **no authorization claim**; the backend owns terminal and store permission.
- `CatalogPanel.tsx` still owns `sessionHasValidScope`, `resolveVerifiedTerminalStore`, typed eligible terminals, `quickScan` (default OFF), `requestVersion/activeLookup` duplicate Enter + stale-response protection, exact FOUND barcode equality and `onAdd` / basket limits. Legacy `TextInput` still exists for basket search and is unchanged.
- No new barcode focus after an in-flight error, native scanner SDK, provider terminal activation, pending-payment journal, or monetary quote. Permission and safe no-payment behavior are **unchanged**.

## Validation / acceptance boundaries

| Surface | Tests/evidence |
| --- | --- |
| Controlled barcode input, native testID, 64-char/Enter props, themes, >=56dp, callbacks | New `__tests__/CatalogBarcodeInput.test.tsx` |
| No focus for signed-out, unverified store, disabled rapid mode, unlisted terminal | New pure focus predicate matrix |
| Real Kasa eligible-terminal lookup, quick scan Enter once and mismatch response | Existing `__tests__/CatalogTerminalPicker.test.tsx` (unchanged) |
| Navigation, basket undo and nonfinancial Kasa scope masking | Existing `__tests__/App.test.tsx` and `__tests__/PosBasketUndoShell.test.tsx` |
| JS/TypeScript/ESLint/Jest plus source HTTP contract | Required **exact PR head** GitHub Actions; no locally run test claimed |
| Real Android focus after hardware keyboard-wedge Enter, external keyboard, TalkBack, 200% font, density and screenshot comparisons | **NOT RUN**; operator/hardware gate remains open |
| Scanner SDK certification, PMS stock/tax/price, PSP/fiscal/receipt | **NOT IMPLEMENTED** here; not eligible for provider acceptance |

## Source handoff

Issue-driven PR must include `docs/agent/sessions/2026-11-28T2208Z-pos-arch-002-mobile.md`, actual exact-head CI and final main merge commit. Check real GitHub CI status over any dated file. A completed source refactor does **not** close LEG-010/LEG-134 or the Kasa epic.
