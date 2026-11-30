# POS-UX-049 | HTTPS oturum kapsamına bağlı giriş alanları

İş kaydı: [#297](https://github.com/kemallaydn/fac-pos-mobile/issues/297). Önceki kaynak kod düzeltmeleri: POS-UX-047 [#294](https://github.com/kemallaydn/fac-pos-mobile/pull/294) ve POS-UX-048 [#296](https://github.com/kemallaydn/fac-pos-mobile/pull/296).

## Doğrulanan kaynak kod riski

`main` `d2efd43c18e3cf7c81cbd79c07ad8e72c9ebfa0a` üzerinde `PosSessionPanel` giriş düğmesini HTTPS `baseUrl` + `session` nesne kimliğine bağlarken `TextInput` alanları doğrudan `setEmail` ve `setPassword` çağırıyordu. Eski native olaylar yeni sunucudaki giriş alanlarına yazabiliyordu. `latestCredentials` yalnız render sırasında güncellendiğinden, aynı native olay kümesinde alan değişimi ve eski submit çalışırsa önceki şifreyle istek gönderme ihtimali bulunuyordu. Bu kaynak kod riskidir; üretimde gerçekleştiği iddia edilmez.

## Değişiklik

- E-posta ve şifre alanları `changeEmail` / `changePassword` aracılığıyla sadece mount edilmiş, aynı `LoginScope` nesnesine ait, henüz oturum açmamış ve eşzamanlı giriş isteği bulunmayan durumda güncellenir. A→B→A bile aynı kapsam değildir; eski native callback sonraki kasiyere bilgi yazamaz.
- Her geçerli input olayı `latestCredentials` ref'ini **React'in sonraki render'ından önce eşzamanlı** günceller. Önceki render'dan kalan `signIn` callback'i eski e-posta veya şifreyle API çağrısı yapamaz.
- Parola, hangi `LoginScope` içinde girildiğine dair ayrı `passwordScopeRef` ile işaretlenir. Sunucu adresi değişince önceki kapsamın parolası kullanılamaz. Email aynı kullanıcı hesabı için kolaylık amacıyla korunabilir, fakat yeni sunucuda parola yeniden girilmelidir. Scope değişimi zaten parolayı siliyor; kontrollü giriş düğmesi artık render öncesi geçişte de devre dışıdır.
- Devam eden girişte TextInput native olayları yok sayılır. Bu, işlem hâlâ sürerken eski bir şifrenin geri gelmesini önler. Mevcut identity/context/JWT expiry, eski token'ı asıl sunucuda iptal ve yerel-önce çıkış akışları değiştirilmedi.

## Test/teslim sınırı

Mevcut `__tests__/PosLoginOriginScope.test.tsx` altında açık/koyu temada eski e-posta/şifre callback, A→B→A, aynı olay kümesinde eski giriş butonu, başka kasiyerin oturumu, devam eden giriş ve unmount senaryoları doğrulanır. Tüm mevcut Jest suite'leri, TypeScript, ESLint, HTTPS ve Source Contracts exact HEAD CI başarıya ulaşmadan merge yapılamaz.

Gerçek Android / fiziksel scanner / yazılım-donanım klavyesi / TalkBack / %200 font / staging / PSP-terminal sağlayıcı / finansal kabul **YAPILMADI**. Yeni backend API, ağ endpoint'i, token kaydı, ödeme izni, native SDK veya bağımlılık yok.