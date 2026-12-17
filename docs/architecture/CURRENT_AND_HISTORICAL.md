# FAC POS Mobile | Aktif ve tarihsel mimari ayrımı

2026-12-17 · kaynak snapshot `52609c49d04dc7db2df63558d191f4d0437a121e`. [AGENTS.md](../../AGENTS.md) ve [canlı sözleşmeler](../../API_CONTRACTS.md) önceliklidir.

| Sınıf | Okuma noktası | Uygulama kararı |
| --- | --- | --- |
| Aktif | [Mimari](../../ARCHITECTURE.md), [AGENTS.md](../../AGENTS.md), [Feature-first evrim](MOBILE_ARCHITECTURE_EVOLUTION.md) | RN Community CLI + TypeScript; tek bağımsız FAC POS backend, feature-first kademeli ayrıştırma, ortak API/scope/business kuralları. Expo yok. |
| Kaynakta var, saha kabulü değil | [Uygulama kabuğu](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/app/PosAppShell.tsx), [typed HTTP client](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/infrastructure/http/PosApiClient.ts), [Issue #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) | Auth/terminal scope, ayrı Kasa/Fiyat Gör, iç identity katalog ve draft/observation kanıtları; yetkili fiyat/fiş/ödeme veya gerçek donanım ispatı değil. |
| Hedef / onay gerektirir | [Retail tasarım planı](../design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md), [Mobil mimari evrimi](MOBILE_ARCHITECTURE_EVOLUTION.md), [Cihaz matrisi](../LEGACY_DEVICE_SDK_MATRIX.md) | Hedef katman yapısı mevcut klasör garantisi değil. Ek navigation/query/state kütüphaneleri seçenek, kurulu veya kendiliğinden onaylı değil. Cihaz profili/varyant için üretici, release ve staging kanıtı gerekir. |
| Yürürlükten kalktı | [05 Aralık 2026 çekilme kaydı](POS_ARCH_003_MULTI_SOURCE_CASHIER_MOBILE.md) | EXTERNAL ERP / PMS / HYBRID routing, source-policy yönetimi ve ERP credential kapsamı yeniden açılamaz. Legacy fiyat alanı güncel fiyat otoritesi değildir. |
| Tarihsel | [Legacy envanteri](../legacy-parity/FEATURE_MATRIX.md), [Kayıt geçmişi](../../PROJECT_STATUS.md), [Kapsamlı uygulama geçmişi](../../IMPLEMENTATION_PLAN.md) | Legacy commit pinleri delil; üretim izinleri değil. Uygulama planı dört modüle bölündü ve kök başlık anchor'ları korundu. Kayıt geçmişi (PROJECT_STATUS) tarihsel bağlantılar için yerinde. Güncel çalışma için [modül brief dizini](../agent/issue-briefs/README.md) ve [yürütme standardı](../agent/EXECUTION_QUEUE.md). |
