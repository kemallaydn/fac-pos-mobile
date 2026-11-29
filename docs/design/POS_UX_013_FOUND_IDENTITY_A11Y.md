# POS-UX-013 | Accessible verified FOUND identity in Market Kasa

Refs mobile #160 (LEG-137), #164 market Kasa; issues remain OPEN for physical acceptance.

Before, Kasa FOUND result showed separate text nodes for product name and stock code/barcode; TalkBack did not get a single complete scoped identity statement and did not hear unverified price/stock state on the row. A new native accessible View groups these two **read-only text nodes**, with a full label including description, stock code, barcode, and **Fiyat ve stok doğrulanmadı**. The "Ürünü taslağa ekle" Pressable remains outside this accessible group, separately actionable and restricted to the existing session/store/terminal and barcode equality gates.

Test source: CatalogTerminalPicker.test.tsx covers full light/dark accessible label, separate add action, no phantom financial approval and removal of summary/actions when session is revoked. Exact-head TypeScript, ESLint, Jest, HTTPS, Source Contracts required. Real Android TalkBack order, 200% font, tablet/handheld and physical scanner NOT RUN. No provider price, tax, stock or payment authorization introduced.
