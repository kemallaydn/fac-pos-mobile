/**
 * LEG-144 partial: public, nonsensitive React Native runtime data only.
 * No device ID, IP, merchant ID, SDK state, provider credentials or financial
 * readiness may be inferred from these dimensions.
 */
type PublicDeviceMetrics = Readonly<{
  os: string;
  osVersion: string | number;
  width: number;
  height: number;
  fontScale: number;
}>;

export type SafeDeviceDiagnostics = Readonly<{
  platform: string;
  viewport: string;
  fontScale: string;
}>;

function safeVersion(value: string | number): string {
  const text = String(value);
  return /^[a-zA-Z0-9._-]{1,24}$/.test(text) ? text : 'Bilinmiyor';
}

function safeDp(value: number): string {
  return Number.isFinite(value) && value > 0 && value <= 10000
    ? String(Math.round(value))
    : 'Bilinmiyor';
}

export function describePublicDeviceMetrics({
  os, osVersion, width, height, fontScale,
}: PublicDeviceMetrics): SafeDeviceDiagnostics {
  const platform = os === 'android' ? 'Android' :
    os === 'ios' ? 'iOS' : 'Diğer platform';
  const validFont = Number.isFinite(fontScale) && fontScale >= 0.5 &&
    fontScale <= 4;
  return {
    platform: platform + ' · sürüm ' + safeVersion(osVersion),
    viewport: safeDp(width) + ' × ' + safeDp(height) + ' dp (uygulama alanı)',
    fontScale: validFont ? Math.round(fontScale * 100) + '%' : 'Bilinmiyor',
  };
}


/**
 * LEG-144: opt-in *public* support note. This formatter deliberately receives
 * only OS/viewport/font scale, not a session, device ID, network URL or journal.
 * It never asserts physical pairing, provider readiness or payment success.
 */
export function buildPublicDeviceSupportSummary(metrics: PublicDeviceMetrics): string {
  const safe = describePublicDeviceMetrics(metrics);
  return [
    'FAC POS · Cihaz tanılama özeti (salt okunur)',
    'İşletim sistemi: ' + safe.platform,
    'Ekran alanı: ' + safe.viewport,
    'Yazı ölçeği: ' + safe.fontScale,
    'Barkod okuyucu: fiziksel olarak doğrulanmadı',
    'Fiş yazıcı ve tartı: fiziksel olarak doğrulanmadı',
    'Ödeme terminali: doğrulanmadı; tahsilat kapalı',
    'Bu özet cihaz bağlantısı, oturum veya ödeme onayı değildir.',
  ].join('\n');
}
