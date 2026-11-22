# POS-MOB-013 | Kasiyer için tek adımlık ürün/adet geri alma

## Kapsam
- İşlemler ekranında yalnızca seçilmiş, oturumu geçerli mağazada **Son ürün değişikliğini geri al** düğmesi bulunur.
- Barkoddan eklenen son ürün, değiştirilen adet ve kaldırılan tek satır eski ürün/adet listesine tek adımda döner. İkinci kez geri alma yapılamaz.
- Bir sonraki düzenleme yalnızca tek geçmiş yuvasını yeniler. Adet değişmiyorsa geçmiş oluşmaz.
- Kullanıcı tüm sepeti bilinçli temizlediğinde, terminal/mağaza seçimini yenilediğinde, sunucu taslağını geri yüklediğinde, çıkış yaptığında, oturumu sona erdiğinde veya sunucu adresini değiştirdiğinde geçmiş **geri dönülmez biçimde sıfırlanır**. Böylece farklı kullanıcı/mağaza/terminalden ürünler geri getirilemez.
- Geçmiş **yalnızca React belleğinde** tutulur. Finansal veri, kullanıcı bilgisi, fiyat, KDV, stok, ödeme veya cihaz kimlik kanıtı kaydedilmez.
- Sunucuda başarıyla saklanan bir taslak, geri alma sonucunda kendiliğinden güncellenmez. Taslak panelinin kaydedilmemiş değişiklik uyarısı gerçek sunucu yanıtına göre işlemeye devam eder.

## Teknik
- `src/features/catalog/basketHistoryModel.ts` saf reducer: `add / quantity / undo / clear / reset / restore`.
- `PosAppShell` içindeki ürün/adet olayları bu reducer'a aktarılır; auth/store temizlemeleri her zaman `reset`, terminal yenileme ve kasiyerin bilinçli liste temizlemesi `clear`, sunucu geri yükleme `restore` kullanır.
- Önceki durum kopyaları yalnızca `barcode, stockCode, description, quantity` taşır; beklenmedik para/ödeme alanları tutulmaz.
- Node testleri: ekleme, adet, kaldırma, geçmişi bir kere kullanma, temizlemede scope izolasyonu, eski sunucu taslağıyla geçmiş canlandırmayı reddetme ve sınırlar.
- Jest React UI testi: düğme, ürün ekleme/geri alma, silinen satırın geri gelmesi, temizleme/geri yükleme/çıkış sonrası düğme davranışı.
- Exact HEAD GitHub Actions sonuçları ayrıca doğrulanmalıdır; Android cihaz ve fiziksel POS testi kullanıcıya ait.

## Açık işler
- Yetkili fiyat/para birimi/KDV sözleşmesi, gerçek satış oluşturma, mali fiş, banka/TMS ve dayanıklı finansal SQLite/outbox tamamlanmadı. Bu özellik POS ödemesi veya offline finansal kayıt değildir.
