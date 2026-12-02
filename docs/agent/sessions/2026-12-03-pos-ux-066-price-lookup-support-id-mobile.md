# POS-UX-066 Fiyat Gör support code session

State: STARTED
Branch: fix/pos-ux-066-price-lookup-support-id
Baseline mobile main: 56dab111ea8541857cd502f359da7ee91f61432a
Backend main: b177407a34a96a1dee88294677714865698de57e

Goal: Show only validated server-generated diagnostic request UUIDv4 in read-only Fiyat Gör errors, never raw errors or tokens. Existing scope protections remain. Add regression tests, require exact-head CI before merge. No payment, price, tax, hardware, vendor, fiscal activation. Android and provider acceptance NOT RUN.
