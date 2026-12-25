# LEG-006 / #75 — current store choice admission

- STARTED: exact integrated base ac061d23f4eb186b07c73a8852bf975c26e9d46b; mobile main 1c93263914d2d8fdfc89f7fca99ae50d2edd1942; backend 26bec888163cdedc608522b1bea126a111bfdf8b. No CI.
- Home store choice was only bound to old rendered session/basket. Retained first tap from empty basket can bypass confirmation after new item added; store/session A-B-A can revive old choices. Fence selection to a render-identified scope including server, actor, current store and basket presence; retain existing two-stage confirmation, local reset and server authorization. No API/schema/operator role/financial changes.
- Test empty→nonempty and A-B-A old first taps, current selection still invokes proper confirmation. #75/#76 physical and staging gates remain open.

## END — narrow source slice verified
- Four new regressions: light/dark empty→nonempty, session A-B-A, same-object bearer replacement. Combined 119/119 Jest suites / 2138 tests, 291/291 source contracts, TypeScript and diff-check PASS. CI, actual staging/hardware NOT RUN; preserve two-step local confirmation; no main merge or issue closure.
