# POS-UX-034 | Stale FOUND add callback guard

Date 2026-11-30T10:58:55.044Z; issue #265; branch fix/pos-ux-034-stale-found-add, baseline mobile main 2d47b31236d390e4139106d1728344ffb5d7258a; backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5.

Cause: FOUND add action had stale FOUND identity guard but no latest-render auth scope guard; before passive effect clears the old FOUND, retained native onPress may attempt onAdd in new host session. Source 31dba35490785b7f7a010d6f2771feb2bb3d8412 adds inCurrentTerminalScope gate at entry before any basket or notice mutation. Test bd382187ccc5f924810e608ebdb68c0292156609 exercises light/dark stale old FOUND onPress after changed session+origin, fresh current FOUND add once. PROJECT_STATUS 2ac8f892fa9b3658f12a652a0b46192168a6b5a1.

Concurrent #264 touches CatalogPanel and PROJECT_STATUS, so if #264 merges first, reconstruct this branch using latest main, preserving its basket clear/search/sort guards/tests, plus POS-UX-034 guarded FOUND add/test, status/session. Rerun both CI on new exact head. No local Node/Jest/TS/ESLint or Android/scanner/TalkBack/200% font/staging/provider acceptance run; no payment or native behavior enabled.
