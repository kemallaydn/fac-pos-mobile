import {PosApiFailure} from '../../infrastructure/http/PosApiClient.ts';

/** This model NEVER interprets ping as financial or terminal readiness. */
export type ConnectionStage =
  | 'idle'
  | 'checking'
  | 'process-reachable'
  | 'invalid-url'
  | 'timeout'
  | 'unreachable'
  | 'unexpected';

export function classifyPingError(error: unknown): ConnectionStage {
  if (error instanceof PosApiFailure) {
    switch (error.kind) {
      case 'CONFIGURATION':
        return 'invalid-url';
      case 'TIMEOUT':
        return 'timeout';
      case 'NETWORK_UNAVAILABLE':
        return 'unreachable';
      default:
        return 'unexpected';
    }
  }
  return 'unexpected';
}

export function describeConnectionStage(stage: ConnectionStage): {
  title: string;
  detail: string;
} {
  switch (stage) {
    case 'idle':
      return {
        title: 'Henüz kontrol edilmedi',
        detail: 'Yalnızca HTTPS sunucu adresiyle isteğe bağlı bağlantı kontrolü yapılır.',
      };
    case 'checking':
      return {
        title: 'Servis sorgulanıyor',
        detail: 'Sadece anonim GET /api/v1/system/ping çağrısı gönderiliyor.',
      };
    case 'process-reachable':
      return {
        title: 'Uygulama sürecine erişildi',
        detail: 'Ping yanıtı UP. Bu sonuç oturum, kasa, banka, ödeme veya cihazın hazır olduğu anlamına gelmez.',
      };
    case 'invalid-url':
      return {
        title: 'Adres geçersiz',
        detail: 'Bir HTTPS kök adresi kullan. Kullanıcı bilgisi, yol, parametre ve güvensiz HTTP kabul edilmez.',
      };
    case 'timeout':
      return {
        title: 'Yanıt zaman aşımına uğradı',
        detail: 'Sunucu durumu bilinmiyor; ödeme başarısızlığı veya tekrar deneme izni anlamına gelmez.',
      };
    case 'unreachable':
      return {
        title: 'Servise ulaşılamadı',
        detail: 'Ağ, sertifika ya da sunucu erişimi kontrol edilmeli. Finansal işlem sonucu bilinmiyor.',
      };
    case 'unexpected':
      return {
        title: 'Beklenmeyen servis yanıtı',
        detail: 'Ping sözleşmesi doğrulanamadı. Bu ekrandan finansal işlem başlatılmaz.',
      };
  }
}
