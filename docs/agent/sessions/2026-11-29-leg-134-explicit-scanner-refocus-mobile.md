# LEG-134 | Explicit safe scanner focus recovery | START

| Field | Verified |
| --- | --- |
| Agent/tool | ChatGPT connected GitHub |
| State | STARTED |
| Started UTC | 2026-11-29T13:23:24.739Z |
| Mobile repo / branch | kemallaydn/fac-pos-mobile / feat/leg-134-explicit-scanner-refocus |
| Mobile main | c19c712a376d66b2b22316818f4ebae1eca75983, branch based at it |
| Backend main | 7fae1c536e3608c17cad010be017b632b5120d41 |
| Backend in-flight | PR #171 exact head 7cae2331f9b54a1617f1022c24f24b85c28e83c4, Verify #46266193201 IN_PROGRESS PostgreSQL16; not merged |
| Mobile open PRs | 0 at START; #218 just merged |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/157 (LEG-134; keep OPEN) |
| Frozen legacy | read-only mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/ProductItems.js |
| Source procedure | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> main/CI |

## Source characterization / constraints

- Frozen legacy `ProductItems.js` subscribes to scanner service on mount, captures keyboard/key events and batches a delayed `findBarcode` call (500ms), provides an explicit `Klavyeden Barkod Girişi` affordance and camera QR route. It toggles global `isBarcodeScan` and suppresses on-screen keyboard in one mode. No device-specific modern RN hardware acceptance or authoritative price/payment guarantee is proved. Never migrate its global KeyEvent/camera/vendor SDK, time-based scan heuristics or hardcoded customer/endpoint values.
- New `CatalogPanel` already uses the extracted `CatalogBarcodeInput` with native forwarded ref, Enter submit, 56dp touch and `shouldFocusCatalogBarcode` auto-focus only for quickScan + trusted selected store and a server-returned eligible terminal. All catalog identity lookups require scope, terminal, input validation and are non-financial.
- Narrow UX gap: after tapping a basket/filter button or external accessibility control, scanner focus cannot be explicitly returned to the barcode field without re-toggling quickScan or manually finding the input. Provide an **explicit focus recovery affordance only** when the current session, store and eligible selected terminal are valid. Do not start a network request or adjust payment, barcodes, basket or auth.

## Planned source-only implementation

1. Pure `canRequestCatalogBarcodeFocus` gate in `catalogScannerFocusModel.ts`: authorized active store/terminal, not busy or fetching terminals. No focus for missing/foreign/revoked context.
2. `CatalogPanel` add accessible `Barkod alanına odaklan` button (>=56dp) with disabled state, no-op when not permitted, no simulated scan, no native scanner SDK, no financial effects. `CatalogBarcodeInput` input ref unchanged.
3. Jest model and React component regression for disabled before selection, enabled after eligible server terminal selection, focus request only (no lookup/payment), scope-change or expiration fail closed. Preserve light/dark and scanner existing tests.
4. Docs / matrix LEG-134 N->P **source-only focus recovery**, status/plan; exact PR-head Mobile JS/TypeScript/ESLint/Jest and Source Contracts completed SUCCESS before squash. No real scanner hardware, phone 360/480 or 200% TalkBack proof; leave #157 OPEN.

## NEXT

- Commit this START session first, implement and run CI via PR; keep backend #171 separate.
