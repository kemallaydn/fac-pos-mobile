# Read-only backend oracle sources

`SaleLifecycle.java` is copied unchanged from the user's `fac-pos-backend` repository
at commit `f8b7175b9b76a3beba8c38b870289180890c71c6`, original path
`src/main/java/com/fac/pos/sales/model/SaleLifecycle.java`.

`python3 scripts/generate-sale-lifecycle-fixture.py` compiles and executes the
archived class to produce `sale-lifecycle-v1.json`. The fixture records provenance
and the source SHA-256. It covers every event on every reachable state, including
rejections. It is a domain parity check, not live backend/device E2E or independent
payment evidence. Update the source, provenance and generated fixture together
when an approved backend contract changes. Never hand-edit successful outcomes.
