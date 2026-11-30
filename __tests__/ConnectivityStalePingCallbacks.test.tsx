import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ConnectivityPanel from '../src/features/connectivity/ConnectivityPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const A = 'https://a.example.test';
const B = 'https://b.example.test';

beforeEach(() => {jest.mocked(createPosApiClient).mockReset();});
afterEach(() => {jest.restoreAllMocks();});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return {promise, resolve, reject};
}

function button(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAllByProps({testID: 'backend-ping-button'})
    .find(node => typeof node.props.onPress === 'function')!;
}

function input(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAllByProps({testID: 'backend-base-url-input'})
    .find(node => node.props.placeholderTextColor !== undefined)!;
}

function message(renderer: ReactTestRenderer.ReactTestRenderer): string {
  const notice = renderer.root.findAllByProps({testID: 'backend-ping-result'})
    .find(node => typeof node.props.accessibilityLabel === 'string')!;
  return String(notice.props.accessibilityLabel);
}

test.each(['light', 'dark'] as const)(
  '%s: old ping handler is denied even after origin A-B-A returns to same text',
  async scheme => {
    const pingA = jest.fn().mockResolvedValue(undefined);
    const pingB = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => ({
      ping: baseUrl === A ? pingA : pingB,
    } as unknown as ReturnType<typeof createPosApiClient>));
    const palette = getPosPalette(scheme);
    const render = (baseUrl: string, locked = false) =>
      <ConnectivityPanel palette={palette} baseUrl={baseUrl}
        locked={locked} onBaseUrlChange={jest.fn()}/>;
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(render(A));});
    try {
      const staleA = button(renderer).props.onPress;
      await act(async () => {staleA();});
      expect(pingA).toHaveBeenCalledTimes(1);
      expect(message(renderer)).toContain('Uygulama sürecine erişildi');
      act(() => {renderer.update(render(B));});
      expect(message(renderer)).toContain('Henüz kontrol edilmedi');
      await act(async () => {staleA();});
      expect(pingA).toHaveBeenCalledTimes(1);
      await act(async () => {button(renderer).props.onPress();});
      expect(pingB).toHaveBeenCalledTimes(1);
      act(() => {renderer.update(render(A));});
      expect(message(renderer)).toContain('Henüz kontrol edilmedi');
      await act(async () => {staleA();});
      expect(pingA).toHaveBeenCalledTimes(1);
      await act(async () => {button(renderer).props.onPress();});
      expect(pingA).toHaveBeenCalledTimes(2);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: old in-flight ping success cannot replace new origin failure state',
  async scheme => {
    const old = deferred<void>();
    const next = deferred<void>();
    const pingA = jest.fn().mockReturnValue(old.promise);
    const pingB = jest.fn().mockReturnValue(next.promise);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => ({
      ping: baseUrl === A ? pingA : pingB,
    } as unknown as ReturnType<typeof createPosApiClient>));
    const palette = getPosPalette(scheme);
    const render = (baseUrl: string) =>
      <ConnectivityPanel palette={palette} baseUrl={baseUrl}
        locked={false} onBaseUrlChange={jest.fn()}/>;
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(render(A));});
    try {
      act(() => {button(renderer).props.onPress();});
      expect(pingA).toHaveBeenCalledTimes(1);
      act(() => {renderer.update(render(B));});
      expect(message(renderer)).toContain('Henüz kontrol edilmedi');
      act(() => {button(renderer).props.onPress();});
      expect(pingB).toHaveBeenCalledTimes(1);
      await act(async () => {old.resolve();});
      expect(message(renderer)).toContain('Servis sorgulanıyor');
      await act(async () => {next.reject(new PosApiFailure('NETWORK_UNAVAILABLE'));});
      expect(message(renderer)).toContain('Servise ulaşılamadı');
      expect(message(renderer)).not.toContain('Uygulama sürecine erişildi');
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: old editable input and retry are denied after session lock changes',
  async scheme => {
    const ping = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue(
      {ping} as unknown as ReturnType<typeof createPosApiClient>,
    );
    const onChange = jest.fn();
    const palette = getPosPalette(scheme);
    const render = (locked: boolean) =>
      <ConnectivityPanel palette={palette} baseUrl={A} locked={locked}
        onBaseUrlChange={onChange}/>;
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(render(false));});
    try {
      const oldInput = input(renderer).props.onChangeText;
      const oldPing = button(renderer).props.onPress;
      act(() => {renderer.update(render(true));});
      expect(input(renderer).props.editable).toBe(false);
      act(() => {oldInput('https://stale.example.test');});
      expect(onChange).not.toHaveBeenCalled();
      await act(async () => {oldPing();});
      expect(ping).not.toHaveBeenCalled();
      // Current operator can still voluntarily check anonymous GET while locked.
      await act(async () => {button(renderer).props.onPress();});
      expect(ping).toHaveBeenCalledTimes(1);
      expect(message(renderer)).toContain('Uygulama sürecine erişildi');
    } finally {act(() => renderer.unmount());}
  },
);

test('two native rapid taps issue only one request and final old callback is inert after unmount', async () => {
  const initial = deferred<void>();
  const ping = jest.fn().mockReturnValueOnce(initial.promise)
    .mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <ConnectivityPanel palette={getPosPalette('light')} baseUrl={A}
      locked={false} onBaseUrlChange={jest.fn()}/>,
  );});
  const retained = button(renderer).props.onPress;
  act(() => {retained(); retained();});
  expect(ping).toHaveBeenCalledTimes(1);
  expect(button(renderer).props.disabled).toBe(true);
  await act(async () => {initial.resolve();});
  expect(button(renderer).props.disabled).toBe(false);
  act(() => {renderer.unmount();});
  await act(async () => {retained();});
  expect(ping).toHaveBeenCalledTimes(1);
});

test('editing address invalidates its earlier pending ping without corrupting the notice', async () => {
  const old = deferred<void>();
  const ping = jest.fn().mockReturnValue(old.promise);
  jest.mocked(createPosApiClient).mockReturnValue(
    {ping} as unknown as ReturnType<typeof createPosApiClient>,
  );
  const onChange = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <ConnectivityPanel palette={getPosPalette('dark')} baseUrl={A}
      locked={false} onBaseUrlChange={onChange}/>,
  );});
  try {
    act(() => {button(renderer).props.onPress();});
    expect(message(renderer)).toContain('Servis sorgulanıyor');
    act(() => {input(renderer).props.onChangeText(B);});
    expect(onChange).toHaveBeenCalledWith(B);
    await act(async () => {old.resolve();});
    expect(message(renderer)).toContain('Henüz kontrol edilmedi');
    expect(message(renderer)).not.toContain('Uygulama sürecine erişildi');
  } finally {act(() => renderer.unmount());}
});
