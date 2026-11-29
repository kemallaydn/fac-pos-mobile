# POS-UX-018 | Scope-bound catalog FOUND identity

Refs #164/#157/#160; secure read-only product identity, NOT payment or device acceptance.

Problem: `CatalogPanel` formerly stored a bare FOUND product identity and rendered it whenever *any* current authorized store existed. Effects reset state on scope transitions, but those resets are not the authority boundary for a reused mounted panel or a delayed async reply. Product identity from Store A must not appear or be added in Store B, even if both are authorized and use identical barcodes.

New `catalogFoundScopeModel.ts` retains the originating session, merchant ID, store ID, API baseUrl, eligible terminal ID and lookup barcode with the read-only catalog item. The pure visibility predicate returns the item only under an exact current verified scope, a still-valid session, and identical item/barcode. Catalog's Add action uses only this `shownFound`, and late request completion compares current rendered scope before updating. Visible product name/stock/barcode/testIDs, existing controls, 56dp, and all basket/price-disabled behavior unchanged.

Jest: direct scope-owner/rotation/expiry/terminal/barcode cases + both light/dark authorized store switch with an unresolved old request; existing scanner Enter, fast auto-add and terminal-list tests stay. CI must complete current-head JavaScript/TS/ESLint/Jest and source contracts SUCCESS; Android TalkBack, scanner, 200% font, provider/staging NOT RUN.
