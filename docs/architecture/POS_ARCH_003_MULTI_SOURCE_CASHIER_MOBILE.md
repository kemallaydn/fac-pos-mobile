# POS-ARCH-003 | External ERP / hybrid direction withdrawn

**Status: WITHDRAWN on 2026-12-05 by user correction.** This document previously described an EXTERNAL ERP and HYBRID source-switching plan based on a conversation accidentally pasted into FAC POS. It is no longer an accepted requirement, roadmap, or authorization to implement provider selection in the mobile app.

FAC POS Mobile remains a single React Native CLI cash register connected to the FAC POS backend. Existing internal catalog identity, shopping basket, cashier UI, secure authentication, reporting and separate payment/device integrations continue according to their own reviewed requirements. Internal pricing and stock are separate POS backlog items, not proof of ERP sourcing.

**Do not reintroduce ERP source selectors, per-capability EXTERNAL/HYBRID routing, provider credentials, or source-activation controls based on this withdrawn document.** No mobile runtime feature was created by this ADR and no mobile code is removed by this correction.

History: backend user-requested rollback #235 removes B3.7/B3.8 and follow-up B3.1–B3.6 source-module removal is tracked separately. Older issue and session text is historical, not an instruction to restart ERP work. Real POS payments remain subject to independent approved fiscal/provider/device contracts.
