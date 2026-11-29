# POS-UX-015 | Read-only Fiyat Gör identity announcement

Refs mobile #160 and #164, source-only partial, physical design acceptance OPEN.

Fiyat Gör's FOUND product previously had three separate native Text nodes without a full grouped accessibility announcement. The existing `price-lookup-found` native View now sets `accessible={true}`, `accessibilityRole="text"` and a single label with **description, stockCode, barcode, and the warning Fiyat ve stok doğrulanmadı**. The original visible text, read-only lookup request and scope gates are untouched. `price-lookup-amount-unavailable` remains present and no price, VAT, tax, stock, checkout or tender is produced.

React TestRenderer Jest covers both color schemes, exact spoken identity, hiding the entire summary on logout and no token/payment display. Original API, scanner/Enter, stale request and 401/403 negative tests remain. Exact-head JavaScript baseline and source-contract CI must both PASS before merge. Real Android TalkBack pronunciation/focus order, large font, physical HID/native scanner and staging/provider acceptance NOT RUN.
