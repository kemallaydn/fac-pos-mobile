# POS-ARCH-003 M1.32 | LEG-013 Read-only product identity search dialog

## START | 2026-12-08T01:07:01.658Z | STARTED

- Agent: ChatGPT connected GitHub editor (no local checkout or Node/Android runner).
- Target: `kemallaydn/fac-pos-mobile`, branch `feat/leg-013-manual-identity-search-dialog` based on mobile main `8b9f8d21285c0d7d523f9ee3ce999bc8e1d17ae6`. Backend main `657499133b823ce84a64bd59aeaf4b8cc4bafa89`; both repos had zero open PRs at start. Mobile post-merge JS [#47937102575](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47937102575) SUCCESS and Source Contracts [#47937102708](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47937102708) SUCCESS. Backend main Verify [#47923383895](https://github.com/kemallaydn/fac-pos-backend/actions/runs/47923383895) SUCCESS.
- Issue: existing [LEG-013 #79](https://github.com/kemallaydn/fac-pos-mobile/issues/79); related [LEG-014 #80](https://github.com/kemallaydn/fac-pos-mobile/issues/80) and internal catalog epic [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327).
- Frozen legacy source OBSERVED: `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/ProductSearchModal/index.js` uses explicit `searchProduct`, keyboard dismiss, service or native library depending on `useServicesOrLibraries`, loading list, clear input/results, and `addItem` invokes sale callback only if `stockPrice[0].unitPrice > 0`. Legacy network catch lacks reset, and prompt says "at least 3" but condition actually checks >0. Old price/catalog authorization and physical device not accepted. Do not port native/PMS fallback or price math.
- Bounded M1.32 goal: use the already integrated typed terminal-scoped `InternalTerminalSearchPanel` as an **explicit modal/dialog** opened via cashier control. No auto search, no old priced add callback. Close and Android back must unmount data; session/merchant/store/terminal/bearer/baseURL/role changes revoke dialog and old open/close native callbacks even after A->B->A. Large accessible touch targets and light/dark.
- Code target: new `InternalProductSearchDialog` and its Jest tests; mount in `CatalogPanel`, record observed-vs-safe details in source matrix/behavior catalog, PROJECT_STATUS and this session. Preserve old read-only GET/paging tests and disabled sale/payment.
- Verification: local tests, Android device, provider staging, fiscal and vendor NOT RUN in connected GitHub editor. Require exact-current PR head JS (TypeScript/ESLint/Jest/HTTPS) and Source Contracts SUCCESS before any squash. Keep #79 OPEN for legacy caller/price/provider/staging/device acceptance.
- Next: create read-only scoped dialog, tests, PR; inspect exact-head CI and merge only on verified green.

## CHECKPOINT | IN_PROGRESS | 2026-12-08

- Created `src/features/catalog/InternalProductSearchDialog.tsx` with typed current-session/role/store/terminal/bearer/expiry/baseURL admission and explicit open; Android back and close are guarded by a unique intent serial. App background and unmount retire dialog. Inner `InternalTerminalSearchPanel` only mounts while dialog is open; existing manual identity-only GET remains unchanged.
- `CatalogPanel.tsx` now mounts `InternalProductSearchDialog` instead of always-visible read-only `InternalTerminalSearchPanel` on exactly its existing eligible-terminal branch.
- Added `__tests__/InternalProductSearchDialog.test.tsx` for light/dark, no auto GET, true read-only selection, denied role/scope, old close vs new open, A→B→A, terminal change, old pending fetch result. Updated frozen legacy behavior catalog, 145-row matrix LEG-013 N→P (partial), and PROJECT_STATUS.
- Commit checkpoint through `71fd325558b6741ecbdd82aa515e3e486c424499`; local Node/Android/physical/staging tests NOT RUN.
- NEXT 1) create PR 2) require both exact-head mobile CI workflows SUCCESS 3) if clean, SHA-locked squash and record remaining evidence on issue #79.
