# POS-UX-035 | Stale basket cancel and scanner refocus

2026-11-30T11:14:58.291Z Issue #267, branch fix/pos-ux-035-stale-basket-cancel-focus, mobile main base fd232e3aa0e09630b88cba0ce10982074d3b5221, backend unchanged 952ca9c99d7b0dae546d489c5cece2ad83a05ad5.

Source 3b8d6e57bff479d9e1c0064cc66c1182ba6cadf9: catalog-barcode-refocus onPress checks latest trusted render scope before focusing, basket-clear-cancel checks scope plus existing unique object ref. Test 06a2ba4ce2eccf066d31fd7c3b66ee658a5cfb1f: light/dark old cancel after session/origin replacement is inert; new operator can cancel a new confirmation then confirm a fresh two-step clear once. PROJECT_STATUS 546341656d611913f43795f881c273b9072a27fb.

Exact PR HEAD source-and-types + contracts completed SUCCESS, PR clean, expected SHA squash and new main push CI confirmation required. No local Jest/TS/ESLint executed; physical Android/scanner/TalkBack/200% font/staging/provider acceptance NOT RUN. No backend/payment/native SDK changes.
