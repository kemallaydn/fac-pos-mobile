# POS-MOB-043 — dormant HOLD request coordinator

Source: backend #87 (POS-BE-060–061), mobile #52. Explicit confirmation, fresh OWNER context, exact OPEN case and selected historical HOLD evidence page precede a single native prepare and exact durable readback. Fresh authorization is rechecked before POST. Once a write is attempted the coordinator remains blocked until explicit authenticated exact request GET returns ownRequest=true and matching evidence. A successful POST receipt does not mark OBSERVED; timeout, conflict, missing record, scope change and stale response do not retry or clear. Recovery never submits. A verified PENDING request is sufficient evidence of submission existence, not approval or sale release.

Native-only scope adapter reuses the existing canonical HTTPS scope factory; no React package or mutation bridge is registered. Coordinator is dependency injected and has no runtime caller. Historical terminal need not be currently SELL-eligible: the backend checks the exact reserved sale/case and OWNER permissions; this is not a new sale. Native storage remains separate, no token persisted.

Eight Jest cases staged. Full CI, Android compilation, device process death, staging and explicit UI/bridge activation remain open. Do not enable POST or claim operational support until these are verified. No payment, provider action, decision or case closure.
