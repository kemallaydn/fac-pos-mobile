# Functional parity migration

- Start from frozen legacy commit with an exact screen/flow inventory. No changes to original repo.
- Write characterization tests/fixture comparisons for amount calculations, change, coupons, split payments, refunds, offline and customer forms.
- Create a new CLI app rather than copying the old RN 0.67 native project wholesale.
- Port pure business logic only after extracting units, side-effects and provider dependencies.
- Port native SDKs as vendor adapters after legal/technical compatibility check, separately from UI.
- Migrate flow by flow: login -> home -> sale/cart -> barcode/product lookup -> promotions -> payments -> TMS sync -> refunds -> daily close/report -> e-archive.
- Every feature needs documented success, failure, retry, unexpected restart and hardware tests.
- Feature parity != production certification. A release requires formal supported-device and payment processing sign-off.
