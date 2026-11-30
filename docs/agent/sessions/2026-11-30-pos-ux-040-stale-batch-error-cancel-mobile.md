# POS-UX-040 | Stale bulk barcode cancellation and rejection

Date 2026-11-30T11:41:42.535Z issue #277, branch fix/pos-ux-040-stale-batch-error-cancel, parent mobile main 01cbf8b6a7f95d20e287fae7afeecdb4de15f778. Backend unchanged.

Source a440a648f9bea6ae88081fde371a09fc4f68c33c: bulk barcode prepare/apply catches and finalizers only mutate state when current request generation and latest render's authenticated session/URL/merchant/store/terminal scope both match; stale native preview cancel checks same live scope before clearing preview. Existing preview double-tap, fingerprint and identity validation retained.

Tests ed6d38d5edd031f84d64f2ee4a575dde5ba167ea: light/dark deferred rejected previous batch request after token/origin replacement, stale old preview cancel no-op, fresh current confirm/cancel still works. Includes explicit RN AppState subscription-shaped mock and cleanup. PROJECT_STATUS aa7a7bf9ef238e39f8662b2a099ce65829d0a6ff.

No local tests run. Require latest exact PR HEAD both source-and-types and contracts completed SUCCESS plus clean mergeability, squash merge expected SHA, then check merged main CI. Real Android/scanner/TalkBack/200% font/staging/provider NOT RUN; no backend/financial/PSP/native SDK change.
