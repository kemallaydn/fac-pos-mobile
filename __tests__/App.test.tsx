import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import App from '../App';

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

test('renders a non-financial POS shell with local phone navigation', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  function screenExists(testID: string) {
    return renderer.root.findAllByProps({testID}).length > 0;
  }

  function pressTab(testID: string) {
    const candidate = renderer.root
      .findAllByProps({testID})
      .find(item => typeof item.props.onPress === 'function');
    expect(candidate).toBeDefined();
    act(() => candidate!.props.onPress());
  }

  expect(screenExists('screen-home')).toBe(true);
  expect(renderer.root.findByProps({testID: 'screen-home-heading'})
    .props.accessibilityRole).toBe('header');
  expect(screenExists('cashier-scope-strip')).toBe(true);
  expect(screenExists('cashier-scope-terminal')).toBe(true);
  expect(screenExists('cashier-scope-store')).toBe(false);
  expect(screenExists('pos-session-login')).toBe(true);
  const submit = renderer.root.findAllByProps({testID: 'pos-login-submit'})
    .find(item => typeof item.props.onPress === 'function');
  expect(submit).toBeDefined();
  expect(submit!.props.disabled).toBe(true);
  expect(screenExists('nav-operations')).toBe(true);
  pressTab('nav-operations');
  expect(screenExists('screen-operations')).toBe(true);
  expect(renderer.root.findByProps({testID: 'screen-operations-heading'})
    .props.accessibilityRole).toBe('header');
  expect(screenExists('cashier-reachability-banner')).toBe(true);
  expect(screenExists('cashier-reachability-status')).toBe(true);
  const reachability = renderer.root.findAllByProps({testID: 'cashier-reachability-status'})
    .find(item => typeof item.props.accessibilityLabel === 'string');
  expect(reachability?.props.accessibilityLabel).toContain('Sunucu adresi ayarlanmadı');
  expect(screenExists('device-diagnostics-panel')).toBe(false);
  expect(screenExists('cashier-workspace')).toBe(true);
  // Phone recent-product history stays in the scroll region; only the
  // unavailable amount and disabled checkout live once in the pinned dock.
  expect(screenExists('cashier-handheld-dock')).toBe(true);
  expect(screenExists('cashier-summary-column')).toBe(true);
  expect(screenExists('cashier-recent-group')).toBe(true);
  expect(screenExists('cashier-amount-unavailable')).toBe(true);
  // The fixture may use large text. Compact still explicitly masks payment;
  // expand to exercise the same permanently disabled checkout button.
  const toggle=renderer.root.findAllByProps({testID:'cashier-dock-toggle'}).find(item=>typeof item.props.onPress==='function');
  if(toggle?.props.accessibilityState.expanded===false){
    expect(renderer.root.findByProps({testID:'cashier-amount-unavailable'}).props.children).toContain('Ödeme kapalı');
    act(()=>toggle.props.onPress());
  }
  const cashierJson = JSON.stringify(renderer.toJSON());
  expect(cashierJson.split('"testID":"cashier-amount-unavailable"').length - 1).toBe(1);
  expect(cashierJson.split('"testID":"cashier-payment-disabled"').length - 1).toBe(1);
  const checkout = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
    .find(item => item.props.accessibilityRole === 'button');
  expect(checkout?.props.disabled).toBe(true);
  expect(checkout?.props.onPress).toBeUndefined();
  expect(screenExists('screen-home')).toBe(false);
  expect(screenExists('catalog-panel')).toBe(true);
  expect(screenExists('catalog-basket')).toBe(true);
  expect(screenExists('basket-search-input')).toBe(true);
  expect(screenExists('catalog-locked')).toBe(true);
  expect(screenExists('catalog-add-button')).toBe(false);
  expect(screenExists('catalog-search-button')).toBe(false);
  expect(screenExists('nav-price-lookup')).toBe(true);
  pressTab('nav-price-lookup');
  expect(screenExists('screen-price-lookup')).toBe(true);
  expect(renderer.root.findByProps({testID: 'price-lookup-heading'})
    .props.accessibilityRole).toBe('header');
  expect(screenExists('cashier-reachability-banner')).toBe(false);
  expect(screenExists('cashier-handheld-dock')).toBe(false);
  expect(screenExists('price-lookup-locked')).toBe(true);
  expect(screenExists('price-lookup-amount-unavailable')).toBe(true);
  expect(screenExists('price-lookup-found')).toBe(false);
  pressTab('nav-settings');
  expect(screenExists('screen-settings')).toBe(true);
  expect(renderer.root.findByProps({testID: 'screen-settings-heading'})
    .props.accessibilityRole).toBe('header');
  expect(screenExists('cashier-reachability-banner')).toBe(false);
  expect(screenExists('cashier-handheld-dock')).toBe(false);
  expect(screenExists('screen-operations')).toBe(false);
  expect(screenExists('connectivity-panel')).toBe(true);
  expect(screenExists('device-diagnostics-panel')).toBe(true);
  expect(screenExists('device-diagnostics-os')).toBe(true);
  expect(screenExists('device-diagnostics-viewport')).toBe(true);
  expect(screenExists('device-diagnostics-font-scale')).toBe(true);
  expect(screenExists('device-diagnostics-payment')).toBe(true);
  const supportJson = JSON.stringify(renderer.toJSON());
  expect(supportJson).toContain('Cihaz bağlantıları doğrulanmadı');
  expect(supportJson).toContain('tahsilat kapalı');
  expect(supportJson).not.toContain('SECRET_TOKEN_NOT_VISIBLE');
  expect(supportJson).not.toContain('ödeme onaylandı');
  const pingButton = renderer.root.findAllByProps({testID: 'backend-ping-button'})
    .find(item => typeof item.props.onPress === 'function');
  expect(pingButton).toBeDefined();
  expect(pingButton!.props.disabled).toBe(true);
  const urlInput = renderer.root.findAllByProps({testID: 'backend-base-url-input'})
    .find(item => typeof item.props.onChangeText === 'function');
  expect(urlInput).toBeDefined();
  act(() => urlInput!.props.onChangeText('https://staging.example.test'));
  pressTab('nav-home');
  expect(screenExists('pos-session-login')).toBe(true);
  expect(screenExists('pos-session-authenticated')).toBe(false);
  act(() => renderer.unmount());
});
