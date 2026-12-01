import {PosApiFailure, type PosApiFailureKind} from
  '../src/infrastructure/http/PosApiClient';
import {describeEligibleTerminalListFailure} from
  '../src/features/terminal/terminalListErrorModel';

const samples: readonly [PosApiFailureKind, string][] = [
  ['UNAUTHORIZED', 'Oturum geçersiz'],
  ['FORBIDDEN', 'terminal yetkisi doğrulanamadı'],
  ['TIMEOUT', 'Sunucuya ulaşılamadı'],
  ['NETWORK_UNAVAILABLE', 'Sunucuya ulaşılamadı'],
  ['CONFIGURATION', 'HTTPS adresi'],
  ['INVALID_RESPONSE', 'terminal listesi doğrulanamadı'],
  ['HTTP_ERROR', 'terminal listesi yüklenemedi'],
];

test.each(samples)('%s produces a sanitized terminal-list operator notice',
  (kind, expected) => {
    const message = describeEligibleTerminalListFailure(
      new PosApiFailure(kind, 503));
    expect(message).toContain(expected);
    expect(message).toMatch(/Oturum|terminal|HTTPS/);
    expect(message).not.toContain('503');
    expect(message).not.toContain('fiyat');
    expect(message).not.toContain('Ürün');
  },
);

test('arbitrary exceptions and forged error shapes never expose their message', () => {
  const secret = 'ACCESS_TOKEN_TEST_DO_NOT_PRINT';
  const unauthorized = describeEligibleTerminalListFailure(
    new Error('https://private-server.example ' + secret));
  const forged = describeEligibleTerminalListFailure({
    kind: 'UNAUTHORIZED', message: secret,
  });
  for (const message of [unauthorized, forged]) {
    expect(message).toBe('Yetkili terminal listesi yüklenemedi. Tekrar dene.');
    expect(message).not.toContain(secret);
    expect(message).not.toContain('private-server');
  }
});
