# POS-UX-033 | Stale basket controls

START 2026-11-30T10:56:44.776Z. Repo kemallaydn/fac-pos-mobile; issue #263; branch fix/pos-ux-033-stale-basket-controls; base mobile main 2d47b31236d390e4139106d1728344ffb5d7258a, backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5.

Source commit 2991c5ef603ce5dd9db537c143900b4f9f3d42d2: gate basket-clear first press and confirmed press, basket search and sort callbacks using latest render `inCurrentTerminalScope()`. Never disable current authorized two-step clear. Test 39e67c58f37aa740af5fb70f4a971243e2bbe67e (refinement 21f0528acf068e634f52b8c45197e020a5db4061): light/dark previously retained clear/search/sort callbacks after new session+origin no-op, current fresh two-step clear calls onClear once. PROJECT_STATUS 5817ad58d03cdf01f79eb06d40904d0701e4c500.

CI not yet run: exact current PR HEAD `source-and-types` and `contracts` both must completed SUCCESS before squash merge; post-main verify checks. Local Jest, TypeScript, ESLint NOT RUN. Real device Android/scanner/TalkBack/200% font/staging/provider NOT RUN. No backend/PSP/payments/native or financial state changes.
