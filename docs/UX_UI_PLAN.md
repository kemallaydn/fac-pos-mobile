# UX/UI plan

Legacy App.js route inventory: Login, Home, SalesMain, Payment, GiftCardPaymentScreen, PriceLookup, RefundOperations, OtherOperations, CustomerOperations, AdvanceWithdrawal, Collections, Reports, WebPayment, Refund, EArchiveInvoice, Settings and related flows.

Design approach:
1. Define spacing/typography/color tokens and dark/light accessibility tests.
2. Handheld and tablet separate responsive layouts using shared interaction logic.
3. Optimize cashier's critical path: scan -> item confirmation -> basket total -> tender -> successful receipt.
4. Large touch controls, hardware keyboard/scanner focus, offline indicator, unambiguous pending/failed/approved status.
5. Separate receipt-print failure from payment failure; never invite a repeat charge just because the printer failed.
6. Measure high-frequency cart re-renders, JS thread blocking, barcode latency, and startup with representative catalog sizes.
7. Validate designs on real terminal screen sizes and scanner/USB/peripheral events.

UI redesign begins only after contracts and payment state semantics are stabilized.
