# POS-MOB retail demo | Refs LEG-020/025/032/046/130–135

START exact integration 307d76c261a9d954d6785aad453e7e4eba3e194d.
Separate development-only rehearsal. Synthetic item identity, count and manual net grams, configurable example tax/discount, deterministic bounded integer calculations, split tender simulation and non-fiscal preview. Never reuse identity basket, authenticated context, financial endpoints, native devices, real data or persistence. Real price, scale encoding, tax/discount, PSP, fiscal and storage policy are not inferred. No transaction or issue closure; production disabled. GS1 variable measure identification: https://support.gs1.org/support/solutions/articles/43000734396-what-is-a-variable-measure-trade-item- ; GİB YN ÖKC: https://ynokc.gib.gov.tr/Home/SSS ; https://ynokc.gib.gov.tr/Home/DuyuruDetay/11196 .

END: 4/4 new focused, 122 suites/2180 Jest, 298 Node, 85 Python, TypeScript and diff pass; lint 0 errors/120 inherited warnings. No native/device/production, certified fiscal, payment, backend integration or issue closure. Backend demo adapter contract not yet available; local-only fixture isolated from production.
