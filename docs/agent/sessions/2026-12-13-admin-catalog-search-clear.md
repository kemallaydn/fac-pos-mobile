# POS-ARCH-003 #327 | Explicit local administrator product search clear

## STARTED | 2026-12-13 UTC

Connected GitHub editor; no local checkout. Mobile main `892815f6f2f34162a00aaa0a994c9d47747965f8` (#429 exact-head JS 2058/2058 + source SUCCESS, main source SUCCESS/JS running). Backend main `f08e7699` post-merge Verify running, #300 new head `292d29b4` queued. Current InternalCatalogListPanel requires deleting query manually and already invalidates list/editor/request state on input edit. Add explicit accessible local search clear, cancel pending reads without auto-fetch, retire older input/submit/clear callbacks while keeping same-render scanner input/Enter. Distinguish filtered empty state and expose loaded-only count. No new HTTP, writes, financial or native authority. Tests for both themes, late read and obsolete events. Full local JS/device/staging NOT RUN; exact-head JS + Source Contracts required.

## PAUSED_CI

Source `fe76af5a`, three Jest regressions `96402438`, status updated. Explicit local search reset revokes pending results and retained native events; ordinary input/Enter remains compatible. Loaded-only count and distinct empty states. Full local JS/device/staging NOT RUN. Next: open PR, require exact-head JS and Source Contracts SUCCESS, recheck base before squash. No extra HTTP/write, provider or production activation.
