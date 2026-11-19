import {PosApiFailure} from '../../infrastructure/http/PosApiClient.ts';

/** Maps released backend HTTP admission outcomes to neutral operator guidance. */
export function describeSignInFailure(error: unknown): string {
  if (error instanceof PosApiFailure) {
    if (error.status === 429) {
      return 'Çok fazla giriş denemesi yapıldı. Kısa bir süre sonra yeniden dene.';
    }
    if (error.status === 503) {
      return 'POS giriş servisi şu anda kullanılamıyor. Bağlantıyı ve servis durumunu kontrol et.';
    }
    if (error.kind === 'CONFIGURATION') {
      return 'Ayarlar bölümüne geçerli bir HTTPS sunucu adresi ve e-posta gir.';
    }
    if (error.kind === 'UNAUTHORIZED') {
      return 'E-posta veya şifre doğrulanamadı.';
    }
    if (error.kind === 'FORBIDDEN') {
      return 'Bu kimliğe etkin POS kullanıcı erişimi tanımlı değil.';
    }
    if (error.kind === 'INVALID_RESPONSE') {
      return 'Sunucu oturum veya mağaza yanıtı geçersiz.';
    }
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
      return 'Sunucuya erişilemedi. Oturumun oluşturulmuş olabileceği doğrulanamadı.';
    }
  }
  return 'Giriş işlemi doğrulanamadı. Sunucu durumunu kontrol et.';
}
