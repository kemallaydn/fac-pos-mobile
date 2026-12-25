import React from 'react';
import {AppState} from 'react-native';

// These tests simulate a user typing in a foreground screen.
const originalState = AppState.currentState;
beforeEach(() => {AppState.currentState = 'active';});
afterEach(() => {AppState.currentState = originalState;});
import ReactTestRenderer, {act} from 'react-test-renderer';
import App from '../App';
import PosNavigationMenu from '../src/app/navigation/PosNavigationMenu';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import {createPosApiClient, type PosMerchantRole} from '../src/infrastructure/http/PosApiClient';

jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  const Native = require('react-native');
  return {
    SafeAreaProvider: ({children}: {children: React.ReactNode}) =>
      ReactLib.createElement(Native.View, null, children),
    SafeAreaView: ({children}: {children: React.ReactNode}) =>
      ReactLib.createElement(Native.View, null, children),
  };
});

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const userId = '3fa8f1d9-7639-4456-a69c-21f32c1944cf';
const merchantId = 'b4fb7e87-d982-4354-870b-c55744cbfa4c';
const storeId = '383f7997-55a4-476b-b187-99f4107ca56b';
const accessToken = 'SECRET_ONLY_IN_MEMORY';

function apiFor(role: PosMerchantRole, expiresAt = '2099-01-01T00:00:00Z') {
  return {
    passwordLogin: jest.fn().mockResolvedValue({
      accessToken, accessTokenExpiresAt: expiresAt,
      user: {id: userId, displayName: 'Operator'},
    }),
    context: jest.fn().mockResolvedValue({
      userId, merchants: [{
        id: merchantId, name: 'Genuine Merchant', role,
        stores: [{id: storeId, name: 'Genuine Store', code: '01'}],
      }],
    }),
    logout: jest.fn().mockResolvedValue(undefined),
    ping: jest.fn().mockResolvedValue({status: 'UP'}),
  };
}

function screenExists(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return renderer.root.findAllByProps({testID}).length > 0;
}
function interactive(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  const node = renderer.root.findAllByProps({testID})
    .find(item => typeof item.props.onPress === 'function');
  expect(node).toBeDefined();
  return node!;
}
function press(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  act(() => interactive(renderer, testID).props.onPress());
}
function change(renderer: ReactTestRenderer.ReactTestRenderer, id: string, value: string) {
  const input = renderer.root.findAllByProps({testID: id})
    .find(item => typeof item.props.onChangeText === 'function');
  expect(input).toBeDefined();
  act(() => input!.props.onChangeText(value));
}
async function login(renderer: ReactTestRenderer.ReactTestRenderer) {
  press(renderer, 'nav-settings');
  change(renderer, 'backend-base-url-input', 'https://pos.example.test');
  press(renderer, 'nav-home');
  change(renderer, 'pos-login-email', 'cashier@example.test');
  change(renderer, 'pos-login-password', 'unit-test-password');
  await act(async () => interactive(renderer, 'pos-login-submit').props.onPress());
  expect(screenExists(renderer, 'pos-session-authenticated')).toBe(true);
  // Before the server-authorized store selection no operational tab is visible.
  expect(screenExists(renderer, 'nav-operations')).toBe(false);
  expect(screenExists(renderer, 'nav-price-lookup')).toBe(false);
  press(renderer, 'store-' + storeId);
}

test.each(['light', 'dark'] as const)(
  'tablet/phone menu obeys explicit routes and retains 56dp accessible targets (%s)',
  color => {
    for (const tablet of [false, true]) {
      let renderer!: ReactTestRenderer.ReactTestRenderer;
      act(() => {
        renderer = ReactTestRenderer.create(
          <PosNavigationMenu
            route="home" tablet={tablet} palette={getPosPalette(color)}
            visibleRoutes={['home', 'settings']}
            onSelectRoute={jest.fn()}
          />,
        );
      });
      expect(screenExists(renderer, 'nav-home')).toBe(true);
      expect(screenExists(renderer, 'nav-settings')).toBe(true);
      expect(screenExists(renderer, 'nav-operations')).toBe(false);
      expect(screenExists(renderer, 'nav-price-lookup')).toBe(false);
      for (const tab of ['nav-home', 'nav-settings']) {
        const pressable = interactive(renderer, tab);
        expect(pressable.props.accessibilityRole).toBe('tab');
        const style = pressable.props.style;
        expect(style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      }
      act(() => renderer.unmount());
    }
  },
);

test('AUDITOR selection hides cashier routes but preserves Settings and never leaks token', async () => {
  const api = apiFor('AUDITOR');
  jest.mocked(createPosApiClient).mockReturnValue(
    api as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<App />);});
  await login(renderer);
  expect(screenExists(renderer, 'nav-home')).toBe(true);
  expect(screenExists(renderer, 'nav-settings')).toBe(true);
  expect(screenExists(renderer, 'nav-operations')).toBe(false);
  expect(screenExists(renderer, 'nav-price-lookup')).toBe(false);
  expect(screenExists(renderer, 'cashier-handheld-dock')).toBe(false);
  expect(screenExists(renderer, 'screen-operations')).toBe(false);
  expect(JSON.stringify(renderer.toJSON())).not.toContain(accessToken);
  press(renderer, 'nav-settings');
  expect(screenExists(renderer, 'device-diagnostics-panel')).toBe(true);
  press(renderer, 'nav-home');
  await act(async () => interactive(renderer, 'pos-logout-button').props.onPress());
  expect(screenExists(renderer, 'pos-session-login')).toBe(true);
  expect(screenExists(renderer, 'nav-operations')).toBe(true); // signed-out disabled preview
  expect(api.logout).toHaveBeenCalledWith(accessToken);
  act(() => renderer.unmount());
});

test('CASHIER selected scope retains unpriced Kasa and disabled payment only', async () => {
  const api = apiFor('CASHIER');
  jest.mocked(createPosApiClient).mockReturnValue(
    api as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<App />);});
  await login(renderer);
  expect(screenExists(renderer, 'nav-operations')).toBe(true);
  expect(screenExists(renderer, 'nav-price-lookup')).toBe(true);
  press(renderer, 'nav-operations');
  expect(screenExists(renderer, 'screen-operations')).toBe(true);
  expect(screenExists(renderer, 'cashier-handheld-dock')).toBe(true);
  const dockToggle=renderer.root.findAllByProps({testID:'cashier-dock-toggle'}).find(item=>typeof item.props.onPress==='function');
  if(dockToggle?.props.accessibilityState.expanded===false){
    expect(renderer.root.findByProps({testID:'cashier-amount-unavailable'}).props.children).toContain('Ödeme kapalı');
    act(()=>dockToggle.props.onPress());
  }
  const checkout = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
    .find(item => item.props.accessibilityRole === 'button');
  expect(checkout?.props.disabled).toBe(true);
  expect(checkout?.props.onPress).toBeUndefined();
  expect(JSON.stringify(renderer.toJSON())).not.toContain(accessToken);
  act(() => renderer.unmount());
});
