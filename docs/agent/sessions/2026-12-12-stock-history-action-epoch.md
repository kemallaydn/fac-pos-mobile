# POS-ARCH-003 #327 | Retire consumed stock observation history actions

## STARTED 2026-12-12 UTC

Connected GitHub editor, no local checkout. Mobile main 3aee378829c84a7362926a971995b5a7e7bb2a2a after #411 JS/source SUCCESS; post-merge 48980069477/48980069566 pending. Backend main 98dc13c5dfdabeae9eeb392d69381ccdb176664b after #291/#292 Verify SUCCESS, main CI pending. No open PRs at baseline. Current history panel protects in-flight duplication but a retained refresh or more action can replay after completion and roll back to captured page. Consume each enabled render generation; block disabled or background native callbacks. Preserve explicit manual read, exact scope, deduplication and existing comparison behavior; no write, live inventory, pricing, provider or financial changes. Tests: rapid duplicate, prior page, disabled callback, inactive state and fresh retry. Full local/mobile physical device/staging NOT RUN. Next: focused patch, exact-head CI, review/squash only if green.

## PAUSED_CI

Refs #327. Admit only current enabled history action generation and foreground session, reject consumed refresh/more callbacks after a newer page and disabled callbacks. Three Jest cases authored; preserve manual retry and scope checks, no write or inventory/finance authority. Full local/device/staging NOT RUN; exact-head JS and source contracts required.
Changes and regressions committed together; check exact PR head, required workflows and mergeability before squash. Post-merge main checks separate. Physical device/staging/provider/finance gates remain open.

## CI correction

Exact head 512b6b8b53dbbaa29d3a43baf724be2cf13f47a6: Source Contracts SUCCESS; JS run 48980275845 TypeScript/ESLint passed; Jest 1968 passed, 1 failed (InternalCatalogListPanel integration). Its React Native mock did not explicitly establish foreground AppState, unlike direct panel cases. Set and restore active state within that existing test; keep production foreground gate and all expectations unchanged. Re-run exact-head JS/source before merge. Local full suite, physical device and staging not run.
