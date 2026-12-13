# POS-ARCH-003 #327 | Scoped catalog editor cancellation

## STARTED | 2026-12-13 UTC

Mobile main `2d699effea60400f5e39537ca7971ec4eae2bbf9` (#427 exact-head JS 2051/2051 and source SUCCESS, main CI pending). Backend main `5909348f` Verify 49120037040 running; #299/#300 current-head CI queued. Connected GitHub editor; no local checkout. InternalCatalogListPanel child cancellation currently checks only current authenticated scope (stock also checks product ID), so a retained cancel callback can clear a later selection, including reopening the same product. Bind cancellation to exact selection object for the four existing admin panels. Keep confirmed mutation's existing read invalidation and all permissions, default-off flags, HTTP and finance unchanged. No legacy/provider behavior claim. Author same-scope A-B-A and sibling regressions. Full local JS/device/staging NOT RUN; exact-head JS + Source Contracts required.
