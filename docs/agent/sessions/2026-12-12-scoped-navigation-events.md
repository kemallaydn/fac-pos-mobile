# LEG-136 #159 | Current-scope navigation events

## STARTED | 2026-12-12 UTC

Connected GitHub editor; no local checkout. Mobile main `8449e9a719228e70c7e1d1bb9b0b29a0d6f17e1a` JS 2024/2024 and Source Contracts SUCCESS. Backend #295 and #296 each Verify 966/966, now merged; post-merge main CI pending. Mobile #420 original JS 2021/2021 and Source Contracts SUCCESS; documentation overlap resolved with current main on new head `7bb3c1f3daf890d5f0d87886350bf0080227ef10`, exact-head retest required. Frozen legacy Home/Tablet/index.js lines 104–125, 218–219 maps configured menus and payment-dependent routing, not audited RBAC. Current shell already guards basket mutations with a render-owned session/store/origin/route identity; navigation and quick Fiyat Gör callbacks still use captured visibleRoutes. Reuse the existing scope fence and recompute current visible routes at dispatch, preserving signed-out preview, fresh legitimate navigation and basket undo. Add shell regressions for same-tick route transition, logout/relogin, store change and role/expiry revocation. No new authority or financial operations. Full local/device/staging NOT RUN; exact-head JS/source required.

## PAUSED_CI

Source c753bf0d, four Jest cases a2fff1a2, status d1e1a588 committed. Navigation reuses existing scope revocation and recomputes role/expiry at dispatch; current legitimate navigation, signed-out preview and basket undo retained. Local full JS/device/staging NOT RUN. No API/native/financial/provider/production changes. Next: open PR; require exact-head JS/source SUCCESS and mergeable state before squash; verify post-merge main separately.
