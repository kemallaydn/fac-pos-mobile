# LEG-013 #79 / POS-ARCH-003 #327 — exact catalog SKU integrity

- STARTED: integration c4170064dad6b7e063c8bea53b71a800c88f0d23. Backend V36__internal_catalog_identity_master.sql enforces UNIQUE (merchant_id, sku), exact case and leading zeros; verified with backend worker. Guard duplicate exact SKUs in shared identity decoder and both accumulated pages. No new API/schema/payment or category authority.
- Test manager and terminal response decoding plus paginated UI, exact duplicate rejection with distinct IDs and aliases, valid case/leading-zero distinctions. External acceptance remains open.

## END
- Combined 119/119 Jest suites, 2152/2152 tests, 293/293 source contracts, TypeScript/diff-check PASS. Existing unrelated two-product fixture corrected to distinct legal SKUs; no assertion weakened. Backend shared migration constraint confirmed. No main merge, CI, production, or external acceptance. #79/#327 stay open.
