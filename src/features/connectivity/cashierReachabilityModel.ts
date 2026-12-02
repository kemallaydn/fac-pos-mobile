import type {ConnectionStage} from './connectionStatus';

/**
 * LEG-139: this is ONLY backend process reachability. It must never be used
 * to authorize a sale, payment, refund, terminal or automatic money retry.
 */
export type CashierReachabilityStage =
  | ConnectionStage
  | 'unconfigured'
  | 'paused';

export const CASHIER_READONLY_PING_INTERVAL_MS = 30_000;

export function describeCashierReachability(stage: CashierReachabilityStage): {
  tone: 'neutral' | 'caution';
  title: string;
  detail: string;
} {
  switch (stage) {
    case 'unconfigured':
      return {
        tone: 'caution',
        title: 'Sunucu adresi ayarlanmadı',
        detail: 'Ayarlar bölümünden HTTPS kök adresi gir. Sepet korunur; satış ve ödeme kapalıdır.',
      };
    case 'paused':
      return {
        tone: 'caution',
        title: 'Bağlantı kontrolü duraklatıldı',
        detail: 'Uygulama ön plana geldiğinde yalnızca anonim servis ping kontrol edilir. Para işlemi tekrar denenmez.',
      };
    case 'idle':
      return {
        tone: 'caution',
        title: 'Bağlantı henüz doğrulanmadı',
        detail: 'Servis erişimi bilinmiyor. Bağlantı kontrolü finansal durum kanıtı değildir.',
      };
    case 'checking':
      return {
        tone: 'caution',
        title: 'Sunucu erişimi kontrol ediliyor',
        detail: 'Yalnızca anonim HTTPS ping gönderiliyor. Önceki ağ sorununun çözüldüğü henüz doğrulanmadı.',
      };
    case 'process-reachable':
      return {
        tone: 'neutral',
        title: 'Sunucu sürecine erişildi',
        detail: 'Ping UP yanıtladı. Oturum, terminal, fiyat, stok, satış ve ödeme hazır olduğu anlamına gelmez.',
      };
    case 'invalid-url':
      return {
        tone: 'caution',
        title: 'Sunucu HTTPS adresi geçersiz',
        detail: 'Ayarlar bölümündeki kök adresi düzelt. Ürün kimlikleri korunur; para işlemi başlatılmaz.',
      };
    case 'timeout':
      return {
        tone: 'caution',
        title: 'Sunucu yanıtı zaman aşımına uğradı',
        detail: 'Erişim bilinmiyor. Sepet korunur. Ödeme, iade veya belirsiz işlem otomatik tekrar edilmez.',
      };
    case 'unreachable':
      return {
        tone: 'caution',
        title: 'Sunucuya ulaşılamıyor',
        detail: 'Ağ, TLS veya sunucu erişimini kontrol et. Sepet korunur; ödeme veya iade otomatik tekrarlanmaz.',
      };
    case 'unexpected':
      return {
        tone: 'caution',
        title: 'Sunucu yanıtı doğrulanamadı',
        detail: 'Ping sözleşmesi beklenen biçimde dönmedi. Finansal işlem durumu bu kontrolle belirlenemez.',
      };
  }
}

// A process-UP observation never belongs to a later origin epoch, even if
// the URL string changes A -> B -> A. This selector is safe before useEffect.
export type CashierReachabilityObservation = Readonly<{
  origin: object;
  stage: CashierReachabilityStage;
  /** Optional opaque support ID from the exact failed HTTP response. */
  diagnosticRequestId?: string;
}>;

export function displayedCashierReachabilityStage(
  observation: CashierReachabilityObservation,
  currentOrigin: object,
  baseUrl: string,
  isForeground: boolean,
): CashierReachabilityStage {
  if (observation.origin === currentOrigin) return observation.stage;
  if (!baseUrl.trim()) return 'unconfigured';
  return isForeground ? 'checking' : 'paused';
}
