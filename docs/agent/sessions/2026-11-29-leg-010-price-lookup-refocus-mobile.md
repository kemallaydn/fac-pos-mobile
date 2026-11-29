# LEG-010 | Authorized manual barcode focus recovery on Fiyat Gör | START

| Field | Verified source/GitHub |
| --- | --- |
| Agent/tool | ChatGPT GitHub source connector |
| State | STARTED |
| UTC | 2026-11-29T14:08:38.598Z |
| Repo/branch/main | kemallaydn/fac-pos-mobile / feat/leg-010-price-lookup-manual-focus / 2d150a3a1a7e6515375b208c37a72c19e02765f9 |
| Partner backend main | 952ca9c99d7b0dae546d489c5cece2ad83a05ad5, PR #173 merged exact 511/511 tests |
| Open PRs | Mobile 0 / Backend 0, verified before branch |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/78 (LEG-010, remains OPEN for real scanner hardware) |
| Frozen source | read-only mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/PriceLookup/index.js |
| Repo protocol | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md, live refs, linked issue |

## Observed frozen behavior and modern gap

- Legacy `PriceLookup/index.js` instantiates `createScannerService`, type===1 adds native findBarcode callback, otherwise records key-event characters and 500ms debounce; on unmount it removes scanner subscription. `clearFocus()` clears the manual field and calls `searchInput.current.focus()` (around lines 61–65); manual TextInput has autoFocus (l144), clear/onFocus behavior (l161). These legacy native/event/IME behaviors are **not certified** on new React Native CLI Android.
- Existing modern dedicated `PriceLookupPanel.tsx` already has read-only identity lookup through server-eligible store/terminal, manual TextInput Enter, 64 chars, request-version stale guard, and disabled, permanent `Fiyat: Kullanılamıyor` placeholder. No provider pricing or fiscal authorization. However it offers no explicit focus recovery control after selecting terminal or moving to another app control. CatalogPanel already provides a manual focus button for LEG-134, but the independent Fiyat Gör view does not.
- For keyboard-wedge scanner reliability on real hardware, user needs an intentional way back to barcode input without initiating another request, with trusted store/terminal and busy/terminal-load gates. Never claim this resolves native scanner SDK/HID acceptance.

## Narrow source-only proposed change

- Add a `TextInput` ref and an accessible min-56dp `price-lookup-barcode-refocus` button in PriceLookupPanel. Enable only while current server-authenticated session/store, selected terminal **from the server-returned eligible list**, idle lookup and idle terminal loader. On press call only `barcodeInputRef.current?.focus()`; no provider call, no text clearing, no result addition, no payment.
- Preserve actual manual Enter keyboard-wedge lookup, stale responses, 64-char validation, native/IME toggles unaffected, price hidden. Add pure gate only if helpful for test. Do NOT auto-focus on screen entry or create a legacy key debounce without real device evidence.
- Jest regression authorized terminal load/selection, locked and expired session, focus button disabled/enabled, no on-press provider lookup/sale, theme and 56dp, stale gate, existing Enter still one read. Keep all prior tests green.
- Update canonical matrix LEG-010 N→P **partial UI source** only, append-only PROJECT_STATUS/IMPLEMENTATION_PLAN and a source design note. Keep issue #78 OPEN for physical HID/SDK, TalkBack, Android, timeout/offline and staging provider security.
- Merge only both current PR HEAD POS Mobile JavaScript baseline verification (TypeScript/ESLint/Jest/HTTPS) and POS Mobile source contracts SUCCESS + mergeable. Local Node and physical Android NOT RUN through connected GitHub.
- No TypeScript provider SDK, pricing, receipts, active payment, server Java, DB or financial flags changed.

## NEXT
1. Persist this START before source changes.
2. Implement narrowly and test, docs, PR refs #78.
3. Recheck exact-head CI and merge only green, otherwise fix same branch.
