# POS-MOB-046 — staged native HOLD journal port

The native Android module maps exact scoped pending, prepare and observe operations to the existing native journal. It is intentionally unregistered, even for debug. The JS adapter accepts only canonical HTTPS/UUID inputs, exact five-field native records, matching prepared target and literal true observation acknowledgement. No fallback or automatic retry. The composition factory injects the port into POS-MOB-043; no production NativeModules lookup or UI caller exists. The existing registered read-only bridge is unchanged in authority.

The coordinator persists before POST and uses exact authenticated GET before observation. OBSERVED records request existence, not approval or sale release. This is not an independent native authorization boundary. Do not register the mutation package before exact-head source and Jest CI, native compilation and restart/process-kill checks, plus enabled staging JWT and error-path validation. No payment, provider or case mutation.

Seven Jest regression cases and one Python registration boundary test staged. CI NOT RUN; backlog #50–55 queued/pending. Runner inventory access unavailable.
