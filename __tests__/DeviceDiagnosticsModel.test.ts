import {buildPublicDeviceSupportSummary, describePublicDeviceMetrics} from '../src/features/device/deviceDiagnosticsModel';

test.each([
  ['android 200 percent font', 'android', 35, 390, 844, 2, 'Android · sürüm 35', '390 × 844 dp (uygulama alanı)', '200%'],
  ['ios 100 percent font', 'ios', '18.1', 430.5, 932, 1, 'iOS · sürüm 18.1', '431 × 932 dp (uygulama alanı)', '100%'],
  ['untrusted OS', 'unknown-device', 'abc', 360, 740, 1.25, 'Diğer platform · sürüm abc', '360 × 740 dp (uygulama alanı)', '125%'],
] as const)(
  'public device metrics: %s',
  (_case, os, osVersion, width, height, fontScale, platform, viewport, scale) => {
    expect(describePublicDeviceMetrics({
      os, osVersion, width, height, fontScale,
    })).toEqual({platform, viewport, fontScale: scale});
  },
);

test('invalid or secret-bearing platform fields fail closed, never leak local identifiers', () => {
  const info = describePublicDeviceMetrics({
    os: 'DEVICE_SECRET_ACCOUNT',
    osVersion: 'secret+token@host.example',
    width: Number.NaN,
    height: Number.POSITIVE_INFINITY,
    fontScale: -3,
  });
  expect(info.platform).toBe('Diğer platform · sürüm Bilinmiyor');
  expect(info.viewport).toBe('Bilinmiyor × Bilinmiyor dp (uygulama alanı)');
  expect(info.fontScale).toBe('Bilinmiyor');
  expect(JSON.stringify(info)).not.toMatch(/SECRET|token|host\.example/i);
  const overflow = describePublicDeviceMetrics({
    os: 'android', osVersion: -1, width: -100,
    height: 100000, fontScale: 12,
  });
  expect(overflow.viewport).toMatch(/Bilinmiyor/);
  expect(overflow.fontScale).toBe('Bilinmiyor');
});

test('the display model has no payment, pairing, vendor SDK or credential fields', () => {
  const info = describePublicDeviceMetrics({
    os: 'android', osVersion: 35, width: 390, height: 844, fontScale: 1,
  });
  expect(Object.keys(info).sort()).toEqual(['fontScale', 'platform', 'viewport']);
});

test('opt-in support note contains only public sanitized runtime fields', () => {
  const note = buildPublicDeviceSupportSummary({
    os: 'android', osVersion: 35, width: 390, height: 844, fontScale: 2,
  });
  expect(note).toBe([
    'FAC POS · Cihaz tanılama özeti (salt okunur)',
    'İşletim sistemi: Android · sürüm 35',
    'Ekran alanı: 390 × 844 dp (uygulama alanı)',
    'Yazı ölçeği: 200%',
    'Barkod okuyucu: fiziksel olarak doğrulanmadı',
    'Fiş yazıcı ve tartı: fiziksel olarak doğrulanmadı',
    'Ödeme terminali: doğrulanmadı; tahsilat kapalı',
    'Bu özet cihaz bağlantısı, oturum veya ödeme onayı değildir.',
  ].join('\n'));
  expect(note).not.toMatch(/merchantId|storeId|JWT|seri numarası|kart numarası/i);
});

test('malicious OS version and invalid dimensions are withheld from support payload', () => {
  const note = buildPublicDeviceSupportSummary({
    os: 'SECRET_TOKEN', osVersion: 'https://secret.host/path?token=JWT_ABC',
    width: Number.NaN, height: Number.POSITIVE_INFINITY, fontScale: -2,
  });
  expect(note).toContain('Diğer platform · sürüm Bilinmiyor');
  expect(note).toContain('Bilinmiyor × Bilinmiyor dp');
  expect(note).toContain('Yazı ölçeği: Bilinmiyor');
  expect(note).toContain('Ödeme terminali: doğrulanmadı');
  expect(note).not.toMatch(/SECRET_TOKEN|secret\.host|JWT_ABC|token=|https:\/\//i);
});
