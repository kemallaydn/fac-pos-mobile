# Legacy contract fixtures

Contract fixture templates are intentionally empty until POS-INT-001. For each API, include:
- Origin file and line numbers in mobile-sales-new
- HTTP verb, path (host stripped), request/response envelope schema
- Sanitized success, validation error, forbidden, timeout/unknown and duplicate cases
- Amount unit, date/time format, locale, and provider status mapping
- Classification: OBSERVED / MOCK / UNKNOWN / PROPOSED
- No real token, PAN/CVV, tax ID, personal identifiers, passwords or active customer data

See fac-pos-backend/API_CONTRACTS.md for backend counterpart.
