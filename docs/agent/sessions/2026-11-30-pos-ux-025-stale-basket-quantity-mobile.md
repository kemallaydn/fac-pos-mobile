# POS-UX-025 | Reject stale quantity control callbacks

START 2026-11-30T10:09:37.196Z, GitHub connector, mobile main `f6701674f8a1d3e4fe6a0b5f8c49236378d52aae`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Issue #247, branch `fix/pos-ux-025-stale-basket-quantity`; open PRs 0 at start. Previous #246 post-main Source Contracts SUCCESS, JavaScript IN_PROGRESS at initial observation.

Source: `CatalogPanel` passes raw `onQuantity` to rows, so stale callbacks can overwrite a newly updated existing line's quantity or act on a re-added barcode. Require same current line snapshot and session/store/url scope before delegating, without changing existing reducers, sale/payment or hardware code. Add targeted Jest (light/dark) and project status. No local test runner; exact-head GitHub CI is required. Physical Android/scanner/TalkBack/%200 font/staging/provider NOT RUN.

## DURING 2026-11-30T10:10:12.581Z
- Source commit `b60ab8ef9af08041969510d9dfb56cbc2e4fb92e`: CatalogPanel only emits quantity updates if still-current line object and session/store/base URL match. No domain/financial scope changes.
- Test commit `555ec196d5053e8e5a02ae92f22a33e913f90185`: light/dark stale +/-/remove/editor callbacks after immutable row updates, removed/readded same identity and store/session switch; current buttons still usable.
- PROJECT_STATUS updated `7d06ea21828c3eebf2958539a36160de6ee06d95`. No local Node/Jest/TS/ESLint or physical Android device tests were executed; exact PR HEAD CI needed.
