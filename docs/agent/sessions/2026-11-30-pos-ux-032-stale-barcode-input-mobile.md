# POS-UX-032 | Stale barcode input and quick scan events

Date 2026-11-30T10:52:59.406Z, issue #261, branch fix/pos-ux-032-stale-barcode-input, based on mobile main 8b6efcb97ed209125c3e9f4dbfdab3d86a71894e. Backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5 unchanged.

Source commit 900241f1a1fbc7826064d382c1f06a996ee571c7: `CatalogPanel.editBarcode` and `toggleQuickScan` require `inCurrentTerminalScope()` before invalidating pending network requests or changing local barcode/quickScan. Existing session, origin, verified merchant/store checks reused. Test commit cedaf85df08f0a17bee24f7affd4941a7b369efa: light/dark retained prior-render callbacks no-op after new session and origin, fresh current input/switch works. PROJECT_STATUS commit d451710267883f9722bfdea6a40bb4144458496a.

No local Node, TS, Jest, ESLint or physical acceptance run. Require exact PR HEAD source-and-types and contracts completed SUCCESS, conflict-free, then squash merge and verify main checks. Android, physical scanner, TalkBack, 200% font, staging/provider tests NOT RUN. No backend, PSP, payment or native SDK touched.
