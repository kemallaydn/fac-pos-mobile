import {PosApiFailure} from '../../infrastructure/http/PosApiClient';

/**
 * Human-readable failures for the read-only eligible-terminal LIST operation.
 *
 * Never display transport error.message, response bodies, bearer tokens, URLs,
 * HTTP status codes or provider details. Neither an error nor this notice
 * grants terminal selection, device pairing or financial authority.
 */
export function describeEligibleTerminalListFailure(error: unknown): string {
  if (error instanceof PosApiFailure) {
    switch (error.kind) {
      case 'UNAUTHORIZED':
        return 'Oturum geçersiz. Tekrar giriş yap.';
      case 'FORBIDDEN':
        return 'Mağaza veya terminal yetkisi doğrulanamadı. Terminal listesi yüklenemedi.';
      case 'TIMEOUT':
      case 'NETWORK_UNAVAILABLE':
        return 'Sunucuya ulaşılamadı. Yetkili terminal listesi yüklenemedi.';
      case 'CONFIGURATION':
        return 'HTTPS adresi veya mağaza kapsamı geçersiz. Terminal listesi yüklenemedi.';
      case 'INVALID_RESPONSE':
        return 'Sunucudan gelen terminal listesi doğrulanamadı. Yeniden yükle.';
      case 'HTTP_ERROR':
        break;
    }
  }
  return 'Yetkili terminal listesi yüklenemedi. Tekrar dene.';
}
