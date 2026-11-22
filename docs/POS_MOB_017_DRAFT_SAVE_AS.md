# POS-MOB-017 | Farklı kaydet: bağımsız ürün taslağı

## Kasiyer akışı
- Mevcut bir kayıtlı taslak veya ürün listesi açıkken **Farklı kaydet: yeni taslak oluştur** butonuna basmak yeni bir **UNPRICED** taslak oluşturur.
- POST `/api/v1/identity-drafts` yalnızca barkod, stok kodu, açıklama ve adedi gönderir. Önceki `draftId` ve `expectedVersion` **asla gönderilmez**, bu yüzden eski taslak değişmez.
- Sunucunun doğrulanmış cevabıyla yeni taslak ID/sürümü kayda alınır. Sonraki normal **Taslağı kaydet** yeni kaydı `PUT` + `expectedVersion` ile günceller.
- Cevap belirsiz veya bağlantı kesilmişse başarı gösterilmez, otomatik POST tekrarlanmaz. Mevcut liste ve sunucuda onaylanmış eski sürüm değiştirilmez.
- Boş liste, oturum süresi dolması ve yetkisiz mağaza/terminalde yeni taslak oluşturulamaz. Arşivlenmiş/ödenmiş satış/ödeme gibi finansal alanlar yoktur.

## Kod / test
- `IdentityDraftPanel.tsx` açıkça ayrı kayıt aksiyonu, mevcut `pending` / jenerasyon güvenliği ve onaylı snapshot davranışını paylaşır.
- Jest: Eski sürüm 4 olan taslaktan yeni ID/sürüm 1 oluşturma, eski ID'nin POST/PUT'ta kullanılmaması, sonraki kaydın yalnız yeni ID/sürüm 1'i güncellemesi, boş listede aksiyonun kilitli kalması.
- Bu değişiklik POS-MOB-016 kayıtlı taslak seçimi PR #26 üstüne hazırlanmış bağımlı PR'dır. Önce #26'nın exact-head CI sonucuyla main'e alınması gerekir.
- Gerçek PMS fiyat, KDV, stok, ödeme ve sertifikalı cihaz testleri bu özelliğin kapsamında değildir.
