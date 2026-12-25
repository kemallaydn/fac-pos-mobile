import React from 'react';
import {AppState, type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CashierConnectivityBanner from '../src/features/connectivity/CashierConnectivityBanner';
import {
  CASHIER_READONLY_PING_INTERVAL_MS,
  describeCashierReachability,
  displayedCashierReachabilityStage,
} from '../src/features/connectivity/cashierReachabilityModel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const originalAppState = AppState.currentState;
let listener: ((state: AppStateStatus) => void) | undefined;
const unsubscribe = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  listener = undefined;
  unsubscribe.mockClear();
  jest.mocked(createPosApiClient).mockReset();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
    if (event === 'change') listener = handler as (state: AppStateStatus) => void;
    return {remove: unsubscribe};
  });
});

afterEach(() => {
  AppState.currentState = originalAppState;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function mount(baseUrl: string, scheme: 'light' | 'dark' = 'light') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CashierConnectivityBanner palette={getPosPalette(scheme)} baseUrl={baseUrl} />,
    );
  });
  return renderer;
}

function notice(renderer: ReactTestRenderer.ReactTestRenderer) {
  const node = renderer.root.findAllByProps({testID: 'cashier-reachability-status'})
    .find(item => typeof item.props.accessibilityLabel === 'string');
  expect(node).toBeDefined();
  return node!;
}

function retry(renderer: ReactTestRenderer.ReactTestRenderer) {
  const node = renderer.root.findAllByProps({testID: 'cashier-reachability-retry'})
    .find(item => typeof item.props.onPress === 'function');
  expect(node).toBeDefined();
  return node!;
}

test.each(['light', 'dark'] as const)(
  'unconfigured Kasa banner never calls network or claims payment readiness (%s)',
  async scheme => {
    const renderer = await mount('', scheme);
    expect(createPosApiClient).not.toHaveBeenCalled();
    expect(notice(renderer).props.accessibilityLabel).toContain('Sunucu adresi ayarlanmadı');
    expect(notice(renderer).props.accessibilityLiveRegion).toBe('polite');
    expect(notice(renderer).props.style.backgroundColor)
      .toBe(getPosPalette(scheme).cautionSoft);
    expect(retry(renderer).props.disabled).toBe(true);
    act(() => jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS * 3));
    expect(createPosApiClient).not.toHaveBeenCalled();
    expect(JSON.stringify(renderer.toJSON())).not.toContain('Ödeme onaylandı');
    act(() => renderer.unmount());
  },
);

test('automatically checks only strict anonymous ping on Kasa mount and bounded intervals', async () => {
  const ping = jest.fn().mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const renderer = await mount('https://pos.example.test');
  expect(createPosApiClient).toHaveBeenCalledWith({
    baseUrl: 'https://pos.example.test', timeoutMs: 6000,
  });
  expect(ping).toHaveBeenCalledTimes(1);
  expect(notice(renderer).props.accessibilityLabel).toContain('Sunucu sürecine erişildi');
  expect(notice(renderer).props.accessibilityLabel).toContain('hazır olduğu anlamına gelmez');
  expect(retry(renderer).props.accessibilityHint).toContain('Ödeme');
  await act(async () => retry(renderer).props.onPress());
  expect(ping).toHaveBeenCalledTimes(2);
  await act(async () => {
    jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS);
  });
  expect(ping).toHaveBeenCalledTimes(3);
  expect(createPosApiClient).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(renderer.toJSON())).not.toContain('ödeme başarılı');
  act(() => renderer.unmount());
  act(() => jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS * 2));
  expect(ping).toHaveBeenCalledTimes(3);
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

test('a failed ping warns and manual retry rechecks GET only without changing transaction state', async () => {
  const ping = jest.fn()
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const renderer = await mount('https://pos.example.test');
  expect(notice(renderer).props.accessibilityLabel).toContain('Sunucuya ulaşılamıyor');
  expect(notice(renderer).props.accessibilityLabel).toContain('Sepet korunur');
  expect(retry(renderer).props.disabled).toBe(false);
  await act(async () => retry(renderer).props.onPress());
  expect(ping).toHaveBeenCalledTimes(2);
  expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
  act(() => renderer.unmount());
});

test('a background transition suppresses polling and stale responses, active resumes GET only', async () => {
  let resolveFirst!: () => void;
  const pending = new Promise<void>(resolve => {resolveFirst = resolve;});
  const ping = jest.fn().mockReturnValueOnce(pending).mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const renderer = await mount('https://pos.example.test');
  expect(ping).toHaveBeenCalledTimes(1);
  act(() => listener?.('background'));
  expect(notice(renderer).props.accessibilityLabel).toContain('duraklatıldı');
  expect(retry(renderer).props.disabled).toBe(true);
  act(() => jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS * 3));
  expect(ping).toHaveBeenCalledTimes(1);
  await act(async () => resolveFirst());
  expect(notice(renderer).props.accessibilityLabel).toContain('duraklatıldı');
  await act(async () => listener?.('active'));
  expect(ping).toHaveBeenCalledTimes(2);
  expect(notice(renderer).props.accessibilityLabel).toContain('Sunucu sürecine erişildi');
  act(() => renderer.unmount());
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

test('changing configured host invalidates the older in-flight result', async () => {
  let resolveOld!: () => void;
  let resolveNew!: () => void;
  const oldPing = new Promise<void>(resolve => {resolveOld = resolve;});
  const newPing = new Promise<void>(resolve => {resolveNew = resolve;});
  const ping = jest.fn().mockReturnValueOnce(oldPing).mockReturnValueOnce(newPing);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const palette = getPosPalette('light');
  const renderer = await mount('https://old.example.test');
  await act(async () => {
    renderer.update(<CashierConnectivityBanner palette={palette} baseUrl="https://new.example.test" />);
  });
  expect(ping).toHaveBeenCalledTimes(2);
  await act(async () => resolveOld());
  expect(notice(renderer).props.accessibilityLabel).toContain('kontrol ediliyor');
  await act(async () => resolveNew());
  expect(notice(renderer).props.accessibilityLabel).toContain('Sunucu sürecine erişildi');
  expect(jest.mocked(createPosApiClient).mock.calls[1][0].baseUrl)
    .toBe('https://new.example.test');
  act(() => renderer.unmount());
});

test.each([
  ['timeout', 'zaman aşımına'],
  ['unreachable', 'ulaşılamıyor'],
  ['invalid-url', 'geçersiz'],
  ['unexpected', 'doğrulanamadı'],
  ['paused', 'duraklatıldı'],
] as const)('failure/unknown %s is always caution and never payment authorization', (state, phrase) => {
  const result = describeCashierReachability(state);
  expect(result.tone).toBe('caution');
  expect((result.title + result.detail)).toContain(phrase);
  expect(result.detail).not.toMatch(/ödemeyi tekrar gönder|ödeme onaylandı|satış başarılı/i);
});


test.each(['light', 'dark'] as const)(
  '%s: old manual retry callback cannot ping a previous configured origin',
  async scheme => {
    const oldPing = jest.fn().mockResolvedValue(undefined);
    const newPing = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => ({
      ping: baseUrl === 'https://old.example.test' ? oldPing : newPing,
    } as unknown as ReturnType<typeof createPosApiClient>));
    const renderer = await mount('https://old.example.test', scheme);
    try {
      const staleRetry = retry(renderer).props.onPress;
      expect(oldPing).toHaveBeenCalledTimes(1);
      await act(async () => {renderer.update(
        <CashierConnectivityBanner palette={getPosPalette(scheme)}
          baseUrl="https://new.example.test"/>,
      );});
      expect(newPing).toHaveBeenCalledTimes(1);
      await act(async () => staleRetry());
      expect(oldPing).toHaveBeenCalledTimes(1);
      expect(newPing).toHaveBeenCalledTimes(1);
      await act(async () => retry(renderer).props.onPress());
      expect(newPing).toHaveBeenCalledTimes(2);
    } finally {act(() => renderer.unmount());}
  },
);

test('an old ping retry never sends a request after backend URL is cleared', async () => {
  const ping = jest.fn().mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const renderer = await mount('https://old.example.test');
  try {
    const staleRetry = retry(renderer).props.onPress;
    expect(ping).toHaveBeenCalledTimes(1);
    await act(async () => {renderer.update(
      <CashierConnectivityBanner palette={getPosPalette('light')} baseUrl=""/>,
    );});
    await act(async () => staleRetry());
    expect(ping).toHaveBeenCalledTimes(1);
    expect(retry(renderer).props.disabled).toBe(true);
    expect(notice(renderer).props.accessibilityLabel).toContain('Sunucu adresi ayarlanmadı');
  } finally {act(() => renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: A-B-A origin change never revives the first native ping retry handler',
  async scheme => {
    const pingA = jest.fn().mockResolvedValue(undefined);
    const pingB = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => ({
      ping: baseUrl === 'https://a.example.test' ? pingA : pingB,
    } as unknown as ReturnType<typeof createPosApiClient>));
    const palette = getPosPalette(scheme);
    const renderer = await mount('https://a.example.test', scheme);
    try {
      const firstARetry = retry(renderer).props.onPress;
      expect(pingA).toHaveBeenCalledTimes(1);
      await act(async () => {renderer.update(
        <CashierConnectivityBanner palette={palette} baseUrl="https://b.example.test"/>,
      );});
      expect(pingB).toHaveBeenCalledTimes(1);
      await act(async () => {renderer.update(
        <CashierConnectivityBanner palette={palette} baseUrl="https://a.example.test"/>,
      );});
      expect(pingA).toHaveBeenCalledTimes(2);
      expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
      const currentARetry = retry(renderer).props.onPress;
      await act(async () => firstARetry());
      expect(pingA).toHaveBeenCalledTimes(2);
      expect(pingB).toHaveBeenCalledTimes(1);
      await act(async () => currentARetry());
      expect(pingA).toHaveBeenCalledTimes(3);
      expect(pingB).toHaveBeenCalledTimes(1);
      expect(notice(renderer).props.accessibilityLabel)
        .not.toMatch(/ödeme başarılı|satış tamamlandı/i);
    } finally {act(() => renderer.unmount());}
  },
);


test.each([
  ['light', 'background'],
  ['dark', 'inactive'],
] as const)(
  '%s: retained native retry before %s cannot ping after foreground resumes',
  async (scheme, leaveState) => {
    const ping = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue(
      {ping} as unknown as ReturnType<typeof createPosApiClient>,
    );
    const renderer = await mount('https://pos.example.test', scheme);
    try {
      const preBackgroundRetry = retry(renderer).props.onPress;
      expect(ping).toHaveBeenCalledTimes(1);

      act(() => listener?.(leaveState));
      expect(retry(renderer).props.disabled).toBe(true);
      const pausedRetry = retry(renderer).props.onPress;
      await act(async () => listener?.('active'));
      expect(ping).toHaveBeenCalledTimes(2);
      expect(notice(renderer).props.accessibilityLabel)
        .toContain('Sunucu sürecine erişildi');

      // Neither a pre-suspend nor a paused native callback may run after resume.
      await act(async () => preBackgroundRetry());
      await act(async () => pausedRetry());
      expect(ping).toHaveBeenCalledTimes(2);

      await act(async () => retry(renderer).props.onPress());
      expect(ping).toHaveBeenCalledTimes(3);
      expect(JSON.stringify(renderer.toJSON()))
        .not.toMatch(/ödeme onaylandı|satış tamamlandı/i);
    } finally {
      act(() => renderer.unmount());
    }
  },
);

test('a retained disabled callback from an in-flight ping cannot start a late GET', async () => {
  let resolveFirst!: () => void;
  const pending = new Promise<void>(resolve => {resolveFirst = resolve;});
  const ping = jest.fn().mockReturnValueOnce(pending).mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const renderer = await mount('https://pos.example.test');
  try {
    expect(retry(renderer).props.disabled).toBe(true);
    const disabledNativeRetry = retry(renderer).props.onPress;
    await act(async () => resolveFirst());
    expect(retry(renderer).props.disabled).toBe(false);

    await act(async () => disabledNativeRetry());
    expect(ping).toHaveBeenCalledTimes(1);

    await act(async () => retry(renderer).props.onPress());
    expect(ping).toHaveBeenCalledTimes(2);
  } finally {
    act(() => renderer.unmount());
  }
});

test('origin-owned render model rejects old UP across A-B-A, empty host and pause', () => {
  const firstA = {baseUrl: 'https://a.example.test'};
  const b = {baseUrl: 'https://b.example.test'};
  const secondA = {baseUrl: 'https://a.example.test'};
  const empty = {baseUrl: ''};
  const observation = {origin: firstA, stage: 'process-reachable' as const};

  expect(displayedCashierReachabilityStage(
    observation, firstA, firstA.baseUrl, true)).toBe('process-reachable');
  expect(displayedCashierReachabilityStage(
    observation, b, b.baseUrl, true)).toBe('checking');
  expect(displayedCashierReachabilityStage(
    observation, secondA, secondA.baseUrl, true)).toBe('checking');
  expect(displayedCashierReachabilityStage(
    observation, empty, empty.baseUrl, true)).toBe('unconfigured');
  expect(displayedCashierReachabilityStage(
    observation, b, b.baseUrl, false)).toBe('paused');
});

test.each(['light', 'dark'] as const)(
  '%s: successful ping from first A never appears as verified during new B or A GET',
  async scheme => {
    let resolveB!: () => void;
    let resolveSecondA!: () => void;
    const pendingB = new Promise<void>(resolve => {resolveB = resolve;});
    const pendingSecondA = new Promise<void>(resolve => {resolveSecondA = resolve;});
    const pingA = jest.fn()
      .mockResolvedValueOnce(undefined).mockReturnValueOnce(pendingSecondA);
    const pingB = jest.fn().mockReturnValue(pendingB);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => ({
      ping: baseUrl === 'https://a.example.test' ? pingA : pingB,
    } as unknown as ReturnType<typeof createPosApiClient>));
    const palette = getPosPalette(scheme);
    const renderer = await mount('https://a.example.test', scheme);
    try {
      expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
      await act(async () => renderer.update(
        <CashierConnectivityBanner palette={palette}
          baseUrl="https://b.example.test"/>,
      ));
      expect(notice(renderer).props.accessibilityLabel)
        .toContain('kontrol ediliyor');
      expect(retry(renderer).props.disabled).toBe(true);
      await act(async () => renderer.update(
        <CashierConnectivityBanner palette={palette}
          baseUrl="https://a.example.test"/>,
      ));
      expect(pingA).toHaveBeenCalledTimes(2);
      expect(pingB).toHaveBeenCalledTimes(1);
      expect(notice(renderer).props.accessibilityLabel)
        .toContain('kontrol ediliyor');
      expect(retry(renderer).props.disabled).toBe(true);
      await act(async () => resolveB());
      expect(notice(renderer).props.accessibilityLabel)
        .toContain('kontrol ediliyor');
      await act(async () => resolveSecondA());
      expect(notice(renderer).props.accessibilityLabel)
        .toContain('Ping UP');
      expect(JSON.stringify(renderer.toJSON())).not.toMatch(
        /ödeme onaylandı|satış tamamlandı/i,
      );
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: only current failed server ping displays verified opaque support code',
  async scheme => {
    const id = 'a1b2c3d4-e5f6-4a11-8abc-0123456789ab';
    const ping = jest.fn()
      .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, id))
      .mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue(
      {ping} as unknown as ReturnType<typeof createPosApiClient>,
    );
    const renderer = await mount('https://pos.example.test', scheme);
    try {
      expect(notice(renderer).props.accessibilityLabel)
        .toContain('Destek istek kodu: ' + id);
      expect(notice(renderer).props.accessibilityLabel)
        .not.toMatch(/Bearer|ödeme onaylandı|satış tamamlandı/i);
      await act(async () => retry(renderer).props.onPress());
      expect(ping).toHaveBeenCalledTimes(2);
      expect(notice(renderer).props.accessibilityLabel).not.toContain(id);
      expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
    } finally {
      act(() => renderer.unmount());
    }
  },
);

test('failed A ping support code is revoked on B and cannot revive on A-B-A', async () => {
  const id = 'a1b2c3d4-e5f6-4a11-8abc-0123456789ab';
  let rejectFirst!: (error: unknown) => void;
  let resolveB!: () => void;
  let resolveNewA!: () => void;
  const oldA = new Promise<void>((_resolve, reject) => {rejectFirst = reject;});
  const b = new Promise<void>(resolve => {resolveB = resolve;});
  const newA = new Promise<void>(resolve => {resolveNewA = resolve;});
  const pingA = jest.fn().mockReturnValueOnce(oldA).mockReturnValueOnce(newA);
  const pingB = jest.fn().mockReturnValue(b);
  jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => ({
    ping: baseUrl === 'https://a.example.test' ? pingA : pingB,
  } as unknown as ReturnType<typeof createPosApiClient>));
  const palette = getPosPalette('light');
  const renderer = await mount('https://a.example.test');
  try {
    await act(async () => renderer.update(
      <CashierConnectivityBanner palette={palette} baseUrl="https://b.example.test"/>,
    ));
    await act(async () => rejectFirst(new PosApiFailure('HTTP_ERROR', 503, id)));
    expect(notice(renderer).props.accessibilityLabel).not.toContain(id);
    await act(async () => renderer.update(
      <CashierConnectivityBanner palette={palette} baseUrl="https://a.example.test"/>,
    ));
    expect(notice(renderer).props.accessibilityLabel).toContain('kontrol ediliyor');
    expect(notice(renderer).props.accessibilityLabel).not.toContain(id);
    await act(async () => resolveB());
    expect(notice(renderer).props.accessibilityLabel).not.toContain(id);
    await act(async () => resolveNewA());
    expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
    expect(notice(renderer).props.accessibilityLabel).not.toContain(id);
  } finally {
    act(() => renderer.unmount());
  }
});


test.each([
  ['light', false], ['dark', false], ['light', true], ['dark', true],
] as const)(
  '%s: a consumed manual reachability retry stays retired after settlement (failure=%s)',
  async (scheme, fails) => {
    const ping = jest.fn().mockResolvedValueOnce(undefined);
    if (fails) ping.mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'));
    else ping.mockResolvedValueOnce(undefined);
    ping.mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue(
      {ping} as unknown as ReturnType<typeof createPosApiClient>,
    );
    const renderer = await mount('https://pos.example.test', scheme);
    try {
      const used = retry(renderer).props.onPress;
      await act(async () => {used(); used();});
      expect(ping).toHaveBeenCalledTimes(2);
      expect(notice(renderer).props.accessibilityLabel).toContain(
        fails ? 'Sunucuya ulaşılamıyor' : 'Ping UP',
      );
      expect(retry(renderer).props.disabled).toBe(false);
      await act(async () => {used(); used();});
      expect(ping).toHaveBeenCalledTimes(2);
      await act(async () => retry(renderer).props.onPress());
      expect(ping).toHaveBeenCalledTimes(3);
      expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: a newer scheduled ping retires the older enabled manual action',
  async scheme => {
    const ping = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue(
      {ping} as unknown as ReturnType<typeof createPosApiClient>,
    );
    const renderer = await mount('https://pos.example.test', scheme);
    try {
      const beforePoll = retry(renderer).props.onPress;
      await act(async () => {
        jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS);
      });
      expect(ping).toHaveBeenCalledTimes(2);
      await act(async () => beforePoll());
      expect(ping).toHaveBeenCalledTimes(2);
      expect(retry(renderer).props.disabled).toBe(false);
      await act(async () => retry(renderer).props.onPress());
      expect(ping).toHaveBeenCalledTimes(3);
      expect(notice(renderer).props.accessibilityLabel).toContain('Ping UP');
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['unknown', 'extension'] as const)(
  'initial %s lifecycle pauses ping until an active event', async state => {
    AppState.currentState = state;
    const ping = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue(
      {ping} as unknown as ReturnType<typeof createPosApiClient>,
    );
    const renderer = await mount('https://pos.example.test');
    try {
      expect(ping).not.toHaveBeenCalled();
      expect(retry(renderer).props.disabled).toBe(true);
      act(() => jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS * 3));
      expect(ping).not.toHaveBeenCalled();
      AppState.currentState = 'active';
      await act(async () => listener?.('active'));
      expect(ping).toHaveBeenCalledTimes(1);
      expect(notice(renderer).props.accessibilityLabel).toContain('Sunucu sürecine erişildi');
    } finally {act(() => renderer.unmount());}
  },
);

test('unknown lifecycle event retires in-flight ping and never presents stale UP', async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => {finish = resolve;});
  const ping = jest.fn().mockReturnValueOnce(pending).mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const renderer = await mount('https://pos.example.test');
  try {
    expect(ping).toHaveBeenCalledTimes(1);
    AppState.currentState = 'unknown';
    act(() => listener?.('unknown'));
    await act(async () => {finish(); await pending;});
    expect(retry(renderer).props.disabled).toBe(true);
    expect(notice(renderer).props.accessibilityLabel).not.toContain('Sunucu sürecine erişildi');
    act(() => jest.advanceTimersByTime(CASHIER_READONLY_PING_INTERVAL_MS * 2));
    expect(ping).toHaveBeenCalledTimes(1);
    AppState.currentState = 'active';
    await act(async () => listener?.('active'));
    expect(ping).toHaveBeenCalledTimes(2);
  } finally {act(() => renderer.unmount());}
});
