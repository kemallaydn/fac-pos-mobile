import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosAppShell from '../src/app/PosAppShell';

jest.mock('react-native-safe-area-context', () => {
  const ReactLocal = require('react');
  const Native = require('react-native');
  return {
    SafeAreaProvider: ({children}: {children: React.ReactNode}) =>
      ReactLocal.createElement(Native.View, null, children),
    SafeAreaView: ({children}: {children: React.ReactNode}) =>
      ReactLocal.createElement(Native.View, null, children),
  };
});

jest.mock('../src/features/session/usePosSessionExpiry', () => ({
  usePosSessionExpiry: jest.fn(),
}));

jest.mock('../src/features/session/PosSessionPanel', () => {
  const ReactLocal = require('react');
  const {View, Pressable, Text} = require('react-native');
  const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
  const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
  const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
  return {
    __esModule: true,
    default: function FakeSessionPanel({
      onAuthenticated, onSelect, onLocalLogout,
    }: {
      onAuthenticated: (value: unknown) => void;
      onSelect: (value: unknown) => void;
      onLocalLogout: () => void;
    }) {
      const element = (id: string, text: string, onPress: () => void) =>
        ReactLocal.createElement(Pressable, {testID: id, onPress},
          ReactLocal.createElement(Text, null, text));
      return ReactLocal.createElement(View, null,
        element('fake-login', 'Oturum', () => onAuthenticated({
          accessToken: 'jwt-test', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
          user: {id: userId, displayName: 'Kasiyer'},
          context: {userId, merchants: [{
            id: merchantId, name: 'Market', role: 'CASHIER',
            stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
          }]},
        })),
        element('fake-select-store', 'Mağaza', () => onSelect({
          merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
        })),
        element('fake-logout', 'Çıkış', onLocalLogout),
      );
    },
  };
});

jest.mock('../src/features/catalog/CatalogPanel', () => {
  const ReactLocal = require('react');
  const {View, Pressable, Text} = require('react-native');
  const item = {
    barcode: '8690000000012', stockCode: 'SKU-12', description: 'Örnek',
  };
  return {
    __esModule: true,
    default: function FakeCatalog({
      lines, onAdd, onQuantity, onClear, onReplace,
    }: {
      lines: readonly {barcode: string; quantity: number}[];
      onAdd: (item: unknown) => void;
      onQuantity: (barcode: string, quantity: number) => void;
      onClear: () => void;
      onReplace: (items: unknown[]) => void;
    }) {
      const element = (id: string, action: () => void) =>
        ReactLocal.createElement(Pressable, {testID: id, onPress: action},
          ReactLocal.createElement(Text, null, id));
      return ReactLocal.createElement(View, {testID: 'fake-catalog'},
        ReactLocal.createElement(Text, {testID: 'fake-line-count'},
          String(lines.reduce((n, line) => n + line.quantity, 0))),
        element('fake-add', () => onAdd(item)),
        element('fake-remove', () => {
          if (lines[0]) onQuantity(lines[0].barcode, 0);
        }),
        element('fake-clear', onClear),
        element('fake-restore', () => onReplace([{...item, quantity: 7}])),
      );
    },
  };
});

test('cashier can undo last scanned product and removed line, but not a terminal clear', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell />);});
  const press = (id: string) => {
    const button = renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function');
    expect(button).toBeDefined();
    act(() => button!.props.onPress());
  };
  const count = () => renderer.root.findByProps({testID: 'fake-line-count'}).props.children;
  const undo = () => renderer.root.findAllByProps({testID: 'basket-undo-last'})
    .find(node => typeof node.props.onPress === 'function');

  expect(renderer.root.findByProps({testID: 'cashier-scope-headline'}).props.children)
    .toBe('Oturum kapalı');
  press('fake-login');
  expect(renderer.root.findAllByProps({testID: 'cashier-scope-name'})).toEqual([]);
  press('fake-select-store');
  expect(renderer.root.findByProps({testID: 'cashier-scope-name'}).props.children)
    .toBe('Kasiyer: Kasiyer');
  expect(renderer.root.findByProps({testID: 'cashier-scope-store'}).props.children)
    .toBe('Mağaza: Market / Merkez (MERKEZ)');
  expect(renderer.root.findByProps({testID: 'cashier-scope-terminal'}).props.children)
    .toMatch(/ödeme kapalı/);
  press('nav-operations');
  expect(count()).toBe('0');
  expect(undo()!.props.disabled).toBe(true);

  press('fake-add');
  expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000012'}))
    .toBeDefined();
  expect(count()).toBe('1');
  expect(undo()!.props.disabled).toBe(false);
  press('basket-undo-last');
  expect(count()).toBe('0');
  expect(undo()!.props.disabled).toBe(true);

  press('fake-add');
  press('fake-remove');
  expect(count()).toBe('0');
  press('basket-undo-last');
  expect(count()).toBe('1');

  press('fake-clear');
  expect(count()).toBe('0');
  expect(undo()!.props.disabled).toBe(true);
  press('fake-restore');
  expect(count()).toBe('7');
  expect(undo()!.props.disabled).toBe(true);

  press('nav-home');
  press('fake-logout');
  expect(renderer.root.findByProps({testID: 'cashier-scope-headline'}).props.children)
    .toBe('Oturum kapalı');
  expect(renderer.root.findAllByProps({testID: 'cashier-scope-store'})).toEqual([]);
  press('nav-operations');
  expect(renderer.root.findAllByProps({testID: 'cashier-recent-8690000000012'}))
    .toEqual([]);
  expect(count()).toBe('0');
  expect(undo()).toBeUndefined();
  act(() => renderer.unmount());
});


test('reselecting the same authorized store keeps the basket and undo history', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const press = (id: string) => {
    const action = renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    expect(action).toBeDefined();
    act(() => {action.props.onPress();});
  };
  try {
    press('fake-login');
    press('fake-select-store');
    press('nav-operations');
    press('fake-add');
    expect(renderer.root.findByProps({testID: 'fake-line-count'}).props.children)
      .toBe('1');
    const undo = () => renderer.root.findAllByProps({testID: 'basket-undo-last'})
      .find(node => typeof node.props.onPress === 'function');
    expect(undo()!.props.disabled).toBe(false);

    press('nav-home');
    // The fake session panel deliberately calls the same ID again. Even a
    // stale/recreated host callback must not erase local unsaved identity lines.
    press('fake-select-store');
    press('nav-operations');
    expect(renderer.root.findByProps({testID: 'fake-line-count'}).props.children)
      .toBe('1');
    expect(undo()!.props.disabled).toBe(false);
    press('basket-undo-last');
    expect(renderer.root.findByProps({testID: 'fake-line-count'}).props.children)
      .toBe('0');
  } finally {act(() => renderer.unmount());}
});
