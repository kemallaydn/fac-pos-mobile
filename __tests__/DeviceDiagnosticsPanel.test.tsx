import React from 'react';
import {AppState, Platform, Share, type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import DeviceDiagnosticsPanel from '../src/features/device/DeviceDiagnosticsPanel';
import {getPosPalette} from '../src/design-system/posTheme';

test.each(['light', 'dark'] as const)(
  'Settings device support is read-only, accessible and honest about external hardware (%s)',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <DeviceDiagnosticsPanel palette={getPosPalette(scheme)} />,
      );
    });
    const root = renderer.root;
    const panel = root.findByProps({testID: 'device-diagnostics-panel'});
    expect(panel.props.style.backgroundColor).toBe(getPosPalette(scheme).surface);
    expect(root.findByProps({testID: 'device-diagnostics-heading'}).props.children)
      .toContain('salt okunur');
    const os = String(root.findByProps({testID: 'device-diagnostics-os'}).props.children);
    expect(os).toContain('İşletim sistemi:');
    expect(os).toContain(Platform.OS === 'android' ? 'Android' :
      Platform.OS === 'ios' ? 'iOS' : 'Diğer platform');
    const viewport = String(root.findByProps({testID: 'device-diagnostics-viewport'}).props.children);
    expect(viewport).toContain('dp (uygulama alanı)');
    const font = String(root.findByProps({testID: 'device-diagnostics-font-scale'}).props.children);
    expect(font).toContain('Yazı ölçeği:');
    // Test renderer has both the PosNotice composite and the actual native View.
    // Assert the native accessible surface rather than its wrapper props.
    const warning = root.findAllByProps({testID: 'device-diagnostics-unverified'})
      .find(node => typeof node.props.accessibilityLabel === 'string');
    expect(warning?.props.accessibilityLabel).toMatch(/doğrulanmadı/);
    const json = JSON.stringify(renderer.toJSON());
    expect(json).toContain('Barkod okuyucu');
    expect(json).toContain('fiş yazıcı');
    expect(json).toContain('tahsilat kapalı');
    expect(json).not.toContain('ödeme başarılı');
    expect(json).not.toContain('terminal eşleşti');
    const shareAction = root.findAllByProps({testID: 'device-diagnostics-share'})
      .find(node => typeof node.props.onPress === 'function');
    expect(shareAction?.props.accessibilityLabel).toBe('Tanılama özetini paylaş');
    expect(shareAction?.props.accessibilityState).toEqual({disabled: false});
    expect(shareAction?.props.style[0].minHeight).toBeGreaterThanOrEqual(56);
    expect(root.findAllByProps({accessibilityRole: 'button'}).length).toBeGreaterThan(0);
    expect(json).not.toContain('SECRET_TOKEN');
    expect(json).not.toContain('merchantId');
    act(() => renderer.unmount());
  },
);


const initialAppState = AppState.currentState;
beforeEach(() => {AppState.currentState = 'active';});
afterEach(() => {AppState.currentState = initialAppState; jest.restoreAllMocks();});

test.each(['light', 'dark'] as const)(
  '%s: support summary is shared only after explicit press and contains no identifiers',
  async scheme => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction, activityType: undefined,
    });
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <DeviceDiagnosticsPanel palette={getPosPalette(scheme)}/>,
    );});
    const button = renderer.root.findAllByProps({testID: 'device-diagnostics-share'})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      expect(share).not.toHaveBeenCalled();
      await act(async () => {button.props.onPress();});
      expect(share).toHaveBeenCalledTimes(1);
      const payload = share.mock.calls[0][0];
      expect(payload.message).toContain('FAC POS · Cihaz tanılama özeti');
      expect(payload.message).toContain('İşletim sistemi:');
      expect(payload.message).toContain('Ekran alanı:');
      expect(payload.message).toContain('Yazı ölçeği:');
      expect(payload.message).toContain('doğrulanmadı');
      expect(payload.message).toContain('tahsilat kapalı');
      expect(JSON.stringify(payload)).not.toMatch(
        /secret|token|bearer|merchantId|storeId|deviceId|serialNumber|https:\/\//i,
      );
      expect(renderer.root.findAllByProps({testID: 'device-diagnostics-share-error'}))
        .toHaveLength(0); // Dismissed share is never reported as successful.
    } finally {act(() => renderer.unmount());}
  },
);

test('support share prevents concurrent dialogs and retained callbacks after unmount', async () => {
  let finish!: () => void;
  const share = jest.spyOn(Share, 'share')
    .mockImplementationOnce(() =>
      new Promise(resolve => {finish = () => resolve({
        action: Share.dismissedAction, activityType: undefined,
      });}))
    .mockResolvedValue({action: Share.dismissedAction, activityType: undefined});
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <DeviceDiagnosticsPanel palette={getPosPalette('light')}/>,
  );});
  const button = () => renderer.root.findAllByProps({testID: 'device-diagnostics-share'})
    .find(node => typeof node.props.onPress === 'function')!;
  const oldHandler = button().props.onPress;
  act(() => {oldHandler(); oldHandler();});
  expect(share).toHaveBeenCalledTimes(1);
  expect(button().props.disabled).toBe(true);
  const oldDisabledHandler = button().props.onPress;
  await act(async () => {finish();});
  expect(button().props.disabled).toBe(false);
  // Pressable may retain its *disabled* handler after the asynchronous
  // share resolves. That old event must not open a surprise new sheet.
  await act(async () => {oldDisabledHandler();});
  expect(share).toHaveBeenCalledTimes(1);
  // A newly rendered enabled handler remains usable intentionally.
  await act(async () => {button().props.onPress();});
  expect(share).toHaveBeenCalledTimes(2);
  act(() => renderer.unmount());
  await act(async () => {oldHandler(); oldDisabledHandler();});
  expect(share).toHaveBeenCalledTimes(2);
});

test('share-sheet exception is not printed or presented to the operator', async () => {
  const share = jest.spyOn(Share, 'share').mockRejectedValue(
    new Error('SECRET_NATIVE_PATH_OR_TOKEN'),
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <DeviceDiagnosticsPanel palette={getPosPalette('dark')}/>,
  );});
  try {
    await act(async () => {
      renderer.root.findAllByProps({testID: 'device-diagnostics-share'})
        .find(node => typeof node.props.onPress === 'function')!.props.onPress();
    });
    expect(share).toHaveBeenCalledTimes(1);
    const warning = renderer.root.findAllByProps({testID: 'device-diagnostics-share-error'})
      .find(node => typeof node.props.accessibilityLabel === 'string');
    expect(warning?.props.accessibilityLabel).toContain('Paylaşım açılamadı');
    expect(JSON.stringify(renderer.toJSON())).not.toContain('SECRET_NATIVE_PATH');
  } finally {act(() => renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: StrictMode effect replay leaves live support share actionable, not automatic',
  async scheme => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction, activityType: undefined,
    });
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <React.StrictMode>
          <DeviceDiagnosticsPanel palette={getPosPalette(scheme)} />
        </React.StrictMode>,
      );
    });
    try {
      expect(share).not.toHaveBeenCalled();
      const currentPress = renderer.root.findAllByProps({
        testID: 'device-diagnostics-share',
      }).find(node => typeof node.props.onPress === 'function')!;
      await act(async () => {currentPress.props.onPress();});
      expect(share).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(share.mock.calls[0][0])).not.toMatch(
        /token|bearer|merchantId|storeId|serialNumber|https:\/\//i,
      );
      expect(renderer.root.findAllByProps({
        testID: 'device-diagnostics-share-error',
      })).toHaveLength(0);
    } finally {
      act(() => renderer.unmount());
    }
  },
);

test.each([
  ['light', false], ['dark', false], ['light', true], ['dark', true],
] as const)(
  '%s: used enabled share action stays consumed after native settlement (failure=%s)',
  async (scheme, fails) => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction, activityType: undefined,
    });
    if (fails) share.mockRejectedValueOnce(new Error('synthetic native failure'));
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <DeviceDiagnosticsPanel palette={getPosPalette(scheme)}/>,
    );});
    const button = () => renderer.root.findAllByProps({testID: 'device-diagnostics-share'})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      const used = button().props.onPress as () => void;
      await act(async () => {used();});
      expect(share).toHaveBeenCalledTimes(1);
      expect(button().props.disabled).toBe(false);
      // A late duplicate of the previously admitted enabled native action
      // is not a new explicit operator gesture, even after settlement.
      await act(async () => {used(); used();});
      expect(share).toHaveBeenCalledTimes(1);
      if (fails) {
        expect(renderer.root.findAllByProps({
          testID: 'device-diagnostics-share-error',
        }).length).toBeGreaterThan(0);
      }
      const fresh = button().props.onPress as () => void;
      await act(async () => {fresh();});
      expect(share).toHaveBeenCalledTimes(2);
      await act(async () => {fresh(); used();});
      expect(share).toHaveBeenCalledTimes(2);
      expect(renderer.root.findAllByProps({
        testID: 'device-diagnostics-share-error',
      })).toHaveLength(0);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light','dark'] as const)(
  '%s inactive device support rejects retained share gestures before and after foreground transitions',
  async scheme => {
    let listener!: (state: AppStateStatus) => void;
    const subscription = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, callback) => {
      listener = callback;
      return {remove: jest.fn()} as ReturnType<typeof AppState.addEventListener>;
    });
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction, activityType: undefined,
    });
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <DeviceDiagnosticsPanel palette={getPosPalette(scheme)}/>,
    );});
    const button = () => renderer.root.findAllByProps({testID: 'device-diagnostics-share'})
      .find(node => typeof node.props.onPress === 'function')!;
    const change = (state: AppStateStatus) => {
      AppState.currentState = state;
      act(() => listener(state));
    };
    try {
      const stale = button().props.onPress;
      AppState.currentState = 'background';
      await act(async () => {stale();});
      expect(share).not.toHaveBeenCalled();
      change('background');
      expect(button().props.disabled).toBe(true);
      const disabled = button().props.onPress;
      change('active');
      expect(button().props.disabled).toBe(false);
      await act(async () => {stale(); disabled();});
      expect(share).not.toHaveBeenCalled();
      await act(async () => {button().props.onPress();});
      expect(share).toHaveBeenCalledTimes(1);
    } finally {
      act(() => renderer.unmount());
      subscription.mockRestore();
    }
  },
);

test('native support sheet remains single-flight through inactive state and resume', async () => {
  let listener!: (state: AppStateStatus) => void;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, callback) => {
    listener = callback;
    return {remove: jest.fn()} as ReturnType<typeof AppState.addEventListener>;
  });
  let finish!: () => void;
  const share = jest.spyOn(Share, 'share')
    .mockImplementationOnce(() => new Promise(resolve => {
      finish = () => resolve({action: Share.dismissedAction, activityType: undefined});
    }))
    .mockResolvedValue({action: Share.dismissedAction, activityType: undefined});
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <DeviceDiagnosticsPanel palette={getPosPalette('light')}/>,
  );});
  const button = () => renderer.root.findAllByProps({testID: 'device-diagnostics-share'})
    .find(node => typeof node.props.onPress === 'function')!;
  const change = (state: AppStateStatus) => {
    AppState.currentState = state;
    act(() => listener(state));
  };
  try {
    act(() => button().props.onPress());
    expect(share).toHaveBeenCalledTimes(1);
    change('inactive');
    change('active');
    expect(button().props.disabled).toBe(true);
    const pendingPress = button().props.onPress;
    act(() => pendingPress());
    expect(share).toHaveBeenCalledTimes(1);
    await act(async () => {finish();});
    expect(button().props.disabled).toBe(false);
    await act(async () => {pendingPress();});
    expect(share).toHaveBeenCalledTimes(1);
    await act(async () => {button().props.onPress();});
    expect(share).toHaveBeenCalledTimes(2);
  } finally {act(() => renderer.unmount());}
});
