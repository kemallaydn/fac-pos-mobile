# POS-UX-018 | Scope-bound Catalog FOUND identity

State: STARTED, 2026-11-29 UTC. Main 98a863815d55d8463da44de723fa2f2ef1050a23. Backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5, no open backend PR. Branch fix/pos-ux-018-catalog-found-scope; concurrent #235 HEAD 0f628d6b2f79c474fe2cc5336b335481b0f2c30c and #236 HEAD 5d62044d4db8aa0b52801a27cae26638bc204e9a, exact-head CI queued. Refs #164 Kasa / #157 scanner / #160 accessible identity; device gates remain open.

## Source observation

CatalogPanel retained found as bare CatalogIdentityItem; render used found && sessionHasValidScope(session) && verifiedStore, not the originating merchant/store/session/terminal/baseUrl/barcode. React effect clears state after scope changes, but a reused valid session/store before cleanup or a delayed response can contaminate the next scope's identity preview. PriceLookupPanel already scopes found results to owner/session/store/barcode.

## Bounded implementation

Store FOUND as identity+original authorization context, derive view-only shownFound by strict matching current session object, verified store IDs, baseURL, selected terminal and input barcode. Require current request canonical scope to match before consuming async lookup result or error. Guard Add using shownFound. New Jest verifies two authorized stores, same barcode, stale response, no cross-store preview/add/old token; preserve fast scan, barcode-enter, 1..999 and money unavailable.

## Gates

No backend, native scanner, provider, payment/PSP/fiscal, prices or taxes. Exact-head JavaScript baseline and Source Contracts workflows BOTH completed SUCCESS + mergeable PR before merge. Real Android scanner, TalkBack, 200% font and staging/provider E2E NOT RUN. Reconcile shared docs after #235/#236 merges; former-head CI becomes stale.