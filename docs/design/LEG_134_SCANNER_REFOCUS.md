# LEG-134 | Explicit scanner-field focus recovery, source-only

**Issue:** [LEG-134 #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157). **State: P, partial UI focus only**. No physical keyboard scanner certification, payment authorization or live vendor integration.

## Characterized frozen legacy source (OBSERVED)

Pinned read-only `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/ProductItems.js` has `createScannerService()` per mounted screen, key-event buffer and 500ms delayed barcode detection, scan-mode Redux flags and a manual `Klavyeden Barkod Girişi` branch with `showSoftInputOnFocus`; it can also dispatch a native camera QR read. The legacy code can call a product lookup when its scanner event fires, but its old hardware behavior, timing heuristics, modal and SDK integration are not certified for modern RN. **Do not copy** KeyEvent, native camera, global scan ownership, old category APIs or authorization assumptions.

## Existing new POS behavior

`CatalogPanel` already forwards the `CatalogBarcodeInput` native TextInput ref. `shouldFocusCatalogBarcode` focuses it on the existing explicit quickScan setting only after session, server-authorized selected merchant/store and server-returned eligible terminal checks; barcode submit and user-initiated lookup still require backend merchant/store/terminal authorization. A FOUND identity is not a price/stock/discount/payment approval.

## Narrow new behavior

When an operator taps a basket/filter/other view and returns to scanning, the focus can be requested without manipulating quickScan mode or faking a hardware key. `CatalogPanel` now displays a **manual, accessible** button `Barkod alanına odaklan` beside the barcode field, with `testID=catalog-barcode-refocus`. It does NOT scan, do a network lookup, auto-add, change the basket, issue payment or send a receipt.

The button is disabled until **all** currently hold: valid in-memory session, verified selected store from server context, a syntactically valid UUID for selected terminal present in the server-returned eligible list, no active catalog request and no terminal list refresh. The optional pure `canRequestCatalogBarcodeFocus` model tests this scope. A stale/expired or foreign session cannot show the catalog controls or a focus action. After selection, pressing the control focuses only the existing input via forwarded TextInput ref; the user must still provide a barcode and separately use Enter or the lookup button. Native scanner hardware integration remains unchanged and not tested.

The original RN TextInput has Enter submit, 64-character input max, labels and 56dp min touch, unchanged. Light/dark palette, all other form fields, keyboard-aware cashier dock and existing financial disabled status remain untouched.

## Source CI evidence and gates

- New `__tests__/Leg134ScannerRefocus.test.tsx`: all pure valid/invalid scope and busy/loading gates, light/dark button disabled before terminal selection and after logout, enabled after authorized server terminal, pressing does not fetch products/alter basket or leak token, foreign/expired/signed-out fail closed.
- Existing `__tests__/CatalogBarcodeInput.test.tsx` & `__tests__/CatalogTerminalPicker.test.tsx`: Enter/wedge and quickScan auto-focus policy, real server terminal selection, duplicate Enter suppression, stale session invalidation. Existing `__tests__/CashierKeyboardAwareDock.test.tsx`: software IME does not expose payments.
- Merge only after exact current Mobile PR HEAD `POS Mobile JavaScript baseline verification` (TypeScript/ESLint/Jest/isolated HTTPS contract tests) AND `POS Mobile source contracts` completed SUCCESS, and conflict-free PR. Local Node/Android tests NOT RUN via connected GitHub.
- **Still NOT RUN:** physical Android phone 360/480dp and tablet 768/1100/1280dp, real HID wedge Enter/double-trigger/noise input, hardware key focus after app resume/rotation, 200% TalkBack focus order, on-screen IME overlay and native scanner, authorized staging provider identity and security review. Code-level focus permission does **not** grant payment/PSP/TMS/fiscal or end-to-end scanner acceptance. Keep #157 OPEN.
