# FAC POS Mobile | Açık issue teknik brief dizini

[AGENTS.md](../../../AGENTS.md) → [Yürütme standardı](../EXECUTION_QUEUE.md) → [Açık issue envanteri](../OPEN_ISSUE_INVENTORY.md) → bu modül dizini.

- **Kapsam:** 2026-12-17 GitHub snapshot'ında doğrulanan 96 benzersiz açık issue. Her issue bir modülde bir kez yer alır. Açık issue metni ve `main`deki gerçek kod, tarihsel notların önündedir.
- **Kanıt dili:** Mevcut kod ve contract bağlantıları kanıt sınırıdır. Gelecek tasarım “onay/gerekir” olarak yazılır. Backend API/schema, provider ve device yetkisi belirsiz olduğunda bekler. “Gate” issue'nun mevcut kanıt şartıdır, yeni kabul değildir.
- **Yürütme:** Exact live head, scope ve dependency düzeyi yeniden doğrulanır; önce mevcut kapanış kanıtı aranır. Onaysız finans/entegrasyon/production aksiyonu kapalı. Kısmi iş için `Refs`, tüm applicable closure gate'leri geçince `Closes`. Repo CI ile canlı cihaz/partner/fiscal testler ayrı.
- **Tarihsel karar ayrımı:** [Aktif ve tarihsel mimari](../../architecture/CURRENT_AND_HISTORICAL.md). GitHub'daki pinli legacy kaynaklar değişmez; hareketli FAC dokümanları `main`e gider.

| Modül | Issue sayısı |
| --- | ---: |
| [Oturum, mağaza ve terminal](01-auth-scope.md) | 5 |
| [Dahili katalog, Fiyat Gör ve scanner](02-catalog-scanner.md) | 9 |
| [Kimlik sepeti ve taslak](03-basket.md) | 11 |
| [Fiyat, kampanya ve ödeme](04-price-checkout.md) | 14 |
| [Sadakat ve müşteri](05-loyalty-customer.md) | 14 |
| [İade, rapor ve gün sonu](06-refund-reports.md) | 11 |
| [E-belge, tahsilat ve avans](07-fiscal-collection.md) | 10 |
| [Native ve cihaz](08-device.md) | 10 |
| [Kasiyer deneyimi, erişilebilirlik ve destek](09-ux-operations.md) | 12 |
| **Toplam** | **96** |
