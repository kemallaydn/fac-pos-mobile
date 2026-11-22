# POS-MOB-015 | Sepette sıralama

## Amaç ve kapsam
- Kasiyer ürün kimliği/adet listesinde **Eklenme sırası**, **Ürün adı A-Z** (Türkçe karşılaştırma) ve **Adet: çoktan aza** seçenekleri arasında anında geçiş yapar.
- Etkin metin araması önce uygulanır, sıralama yalnızca eşleşen görünen satırlarda çalışır.
- Aynı ada sahip ürünler barkodla, aynı adede sahip ürünler de barkodla deterministik şekilde sıralanır.
- React state dışındaki ürün listesi, miktarlar, sunucudaki taslak sürümü ve veri kayıt sırası değişmez. İşlem herhangi bir API çağrısı, fiyat/KDV/ödeme eylemi içermez.
- Filtre veya sıralama değişimi alışveriş listesini, geri alma geçmişini ya da sunucu taslağını silmez. Varsayılan seçenek orijinal eklenme sırasıdır.

## Teknik ve test
- Saf `sortCatalogDraft` fonksiyonu her zaman yeni bir dizi döndürür, ürün satırlarını yeniden yazmaz.
- `CatalogPanel` içinde erişilebilir radio kontrolleri ve seçili durum vardır.
- Node sözleşme testi Türkçe ürün adlarını, eşit adet bağlamını, arama + sıralama uyumunu ve dizinin değişmediğini doğrular.
- React Jest testi eklenme sırası, ad, adet ve barkod araması üzerinden render edilen satırların sırasını ve callback'lerin çağrılmadığını kontrol eder.
- Son fiziksel Android ve tarayıcı cihaz testi kullanıcıya bırakılmıştır; CI exact HEAD tamamlanmadan merge yapılmamalıdır.

## Açık sınırlar
- PMS yetkili fiyat, stok ve KDV sözleşmesi olmadan gerçek satış veya ödeme açılmaz.
