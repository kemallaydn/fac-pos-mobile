# LEG-010 | Independent Fiyat Gör scanner focus recovery (partial source UX)

**Issue:** [LEG-010 mobile #78](https://github.com/kemallaydn/fac-pos-mobile/issues/78), remains OPEN. Hardware-scanner acceptance is not satisfied by React Native/Jest source tests.

## Exact frozen legacy evidence (OBSERVED)

Pinned read-only `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/PriceLookup/index.js`:
- Instantiates `createScannerService()` on construction and subscribes near lines 34–50: scanner `type===1` calls `findBarcode`, another mode accumulates raw key events into an in-memory barcode and triggers a 500ms debounce. Unsubscribes on unmount near line 54.
- `searchInput` ref, `clearFocus()` clears input and calls `searchInput.current.focus()` near lines 61–65. Manual entry has `autoFocus` around line 144, a search button and a separate scanner/manual mode, with software keyboard visibility flags.
- Barcode is trimmed; `getItem(barcode)` and matching provider barcode gate determine identity, but old price derivation and stock/VAT/provider APIs are **not verified authoritative**. No native SDK/event permissions, buffer timing, driver focus/camera/IME or device hardware capability is demonstrated by reading JS.

## Current modern source and safe improvement

- `PriceLookupPanel` already implements the dedicated read-only **Fiyat Gör** route, authenticated server-owned merchant/store from current session, explicit eligible server-returned terminal selection, controlled TextInput with Enter/64-character input, retry-safe request-version invalidation, native TextInput `editable=!busy`, no basket writes and always `Fiyat: Kullanılamıyor`. A FOUND identity is not a price/stock/tax/payment authorization.
- The independent Fiyat Gör screen lacked an explicit manual way back to its TextInput after tapping terminal/filter/other app controls; the Kasa screen already has one. No modal, virtual key and scanner native driver is required for a simple keyboard-wedge focus recovery.
- Add `price-lookup-barcode-refocus`: accessible **“Barkod alanına odaklan”** button with at least 56dp touch target, enabled only for a currently valid authenticated session + server-verified store + selected terminal still in the current eligible list, with no pending read/terminal refresh.
- Button invokes only `focusAuthorizedPriceLookupBarcode(canRefocus, barcodeInputRef.current)` -> `TextInput.focus()`. It does **not** clear or alter barcode, send a lookup, auto-add a basket line, guess price, launch camera/QR, call vendor SDK, charge money, or change quickScan mode. It is disabled until explicitly authorized and while a read is in flight; no automatic focus on screen entry.
- Existing native keyboard-wedge Enter and explicit `Ürün kimliğini sorgula` remain independently gated, and all stale/NOT_FOUND/UNKNOWN/bad-code handling is unchanged. Session expiry/foreign store never exposes the action. No same-SHA CI passing test is physical evidence.

## Source regression & remaining acceptance

- New `__tests__/Leg010PriceLookupRefocus.test.tsx`: deterministic helper no-op when unauthorized or input absent, call fake focus only when allowed; two theme authorized terminal load vs no terminal, 56dp accessibility, **zero provider/network requests on focus**, no token display or price, busy/duplicate Enter no second lookup, signed-out/expired/foreign store locked.
- Existing `__tests__/PriceLookupPanel.test.tsx`, `__tests__/CatalogBarcodeInput.test.tsx`, `__tests__/Leg134ScannerRefocus.test.tsx` must remain green.
- Exact current PR HEAD POS Mobile JavaScript baseline (TypeScript/ESLint/Jest/isolated HTTPS source) plus POS Mobile source contracts both COMPLETED SUCCESS, and mergeable PR required. Local Node/Android tests NOT RUN via GitHub source connector.
- **Still NOT RUN/blocked:** real Android HID wedge scanner focus/blur and Enter, actual driver type 1 attach/detach, 500ms key buffers and rapid succession, IME/camera, Android background/foreground/restart, TalkBack/200% font 360/480/768/1280dp, authenticated staging terminal, signed PMS provider/stock/price/currency/VAT, fiscal/PSP/TMS and independent security acceptance. Matrix **P is partial source focus UX only** and issue #78 stays OPEN.
