import {AppState} from 'react-native';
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
  const otherStoreId = '772827d6-26ee-4be8-9344-bbc8c707657d';
  let latestAuth: {context: {merchants: {role: string}[]}} | null = null;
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
        element('fake-login', 'Oturum', () => {
          const nextAuth = {
          accessToken: 'jwt-test', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
          user: {id: userId, displayName: 'Kasiyer'},
          context: {userId, merchants: [{
            id: merchantId, name: 'Market', role: 'CASHIER',
            stores: [
              {id: storeId, name: 'Merkez', code: 'MERKEZ'},
              {id: otherStoreId, name: 'Kuzey', code: 'KUZEY'},
            ],
          }]},
          };
          latestAuth = nextAuth;
          onAuthenticated(nextAuth);
        }),
        element('fake-role-auditor', 'Rolü düşür', () => {
          if (latestAuth) latestAuth.context.merchants[0].role = 'AUDITOR';
        }),
        element('fake-select-store', 'Mağaza', () => onSelect({
          merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
        })),
        element('fake-select-other-store', 'Diğer Mağaza', () => onSelect({
          merchantId, storeId: otherStoreId,
          merchantName: 'Market', storeName: 'Kuzey',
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
      lines, onAdd, onBatchAdd, onQuantity, onClear, onReplace,
    }: {
      lines: readonly {barcode: string; quantity: number}[];
      onAdd: (item: unknown) => void;
      onBatchAdd: (items: unknown[]) => void;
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
        element('fake-batch-add', () => onBatchAdd([item])),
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


test('stale Kasa native callbacks cannot mutate a newly authenticated cashier basket', () => {
    // The same native handler references are retained across a full logout.
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
    const callback = (id: string) => renderer.root
      .findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!.props.onPress;
    const press = (id: string) => act(() => callback(id)());
    const count = () => renderer.root.findByProps({
      testID: 'fake-line-count',
    }).props.children;
    try {
      press('fake-login');
      press('fake-select-store');
      press('nav-operations');
      press('fake-add');
      expect(count()).toBe('1');
      const old = [
        callback('fake-add'), callback('fake-batch-add'),
        callback('fake-remove'), callback('fake-clear'),
        callback('fake-restore'), callback('basket-undo-last'),
      ];
      press('nav-home');
      // Revoke during logout dispatch; old handler must already be inert
      // in the same React batch, without waiting for another render.
      act(() => {
        callback('fake-logout')();
        old[3](); // old clear callback
      });
      press('fake-login'); // Mock returns the SAME user and same token string.
      press('fake-select-store');
      press('nav-operations');
      press('fake-add');
      expect(count()).toBe('1');
      act(() => {old.forEach(handler => handler());});
      expect(count()).toBe('1');
      const newUndo = callback('basket-undo-last');
      act(() => {newUndo();});
      expect(count()).toBe('0');
      expect(renderer.root.findAllByProps({testID: 'basket-undo-last'})
        .find(node => typeof node.props.onPress === 'function')!.props.disabled)
        .toBe(true);
    } finally {act(() => renderer.unmount());}
});

test('old Kasa handlers cannot alter new store or a later visit to the same route', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const callback = (id: string) => renderer.root
    .findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!.props.onPress;
  const press = (id: string) => act(() => callback(id)());
  const count = () => renderer.root.findByProps({testID: 'fake-line-count'})
    .props.children;
  try {
    press('fake-login');
    press('fake-select-store');
    press('nav-operations');
    press('fake-add');
    const oldAdd = callback('fake-add');
    const oldUndo = callback('basket-undo-last');
    const oldClear = callback('fake-clear');

    // Navigation revokes native callbacks synchronously, without resetting
    // the current operator's legitimate, volatile undo history.
    act(() => {
      callback('nav-home')();
      oldClear();
      oldUndo();
      oldAdd();
    });
    press('nav-operations');
    expect(count()).toBe('1');
    press('basket-undo-last');
    expect(count()).toBe('0');

    // A real authorized store switch resets history, but an old callback
    // cannot add/restore/undo newly scanned identities in the other store.
    press('fake-add');
    const previousStoreAdd = callback('fake-add');
    const previousStoreUndo = callback('basket-undo-last');
    press('nav-home');
    press('fake-select-other-store');
    press('nav-operations');
    expect(count()).toBe('0');
    press('fake-add');
    expect(count()).toBe('1');
    act(() => {
      previousStoreAdd();
      previousStoreUndo();
    });
    expect(count()).toBe('1');
    press('basket-undo-last');
    expect(count()).toBe('0');
  } finally {act(() => renderer.unmount());}
});

test('retired disabled and older enabled undo callbacks cannot revert a later edit', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const callback = (id: string) => renderer.root
    .findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!.props.onPress;
  const press = (id: string) => act(() => callback(id)());
  const count = () => renderer.root.findByProps({testID: 'fake-line-count'})
    .props.children;
  try {
    press('fake-login');
    press('fake-select-store');
    press('nav-operations');
    const oldDisabledUndo = callback('basket-undo-last');
    press('fake-add');
    expect(count()).toBe('1');
    act(() => oldDisabledUndo());
    expect(count()).toBe('1');
    const enabledUndo = callback('basket-undo-last');
    press('fake-add');
    expect(count()).toBe('2');
    act(() => enabledUndo());
    expect(count()).toBe('2');
    press('basket-undo-last');
    expect(count()).toBe('1');
  } finally {act(() => renderer.unmount());}
});


test('expired session cannot mutate volatile Kasa basket through retained native events', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const callback = (id: string) => renderer.root
    .findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!.props.onPress;
  const press = (id: string) => act(() => callback(id)());
  const clock = jest.spyOn(Date, 'now');
  try {
    clock.mockReturnValue(Date.parse('2090-01-01T00:00:00.000Z'));
    press('fake-login');
    press('fake-select-store');
    press('nav-operations');
    press('fake-add');
    expect(renderer.root.findByProps({testID: 'fake-line-count'})
      .props.children).toBe('1');
    const oldClear = callback('fake-clear');
    const oldUndo = callback('basket-undo-last');
    const oldAdd = callback('fake-add');
    // The native callback may fire before the session expiration timer
    // or an AppState foreground recheck; always gate at dispatch time.
    clock.mockReturnValue(Date.parse('2100-01-01T00:00:00.000Z'));
    act(() => {oldClear(); oldUndo(); oldAdd();});
    expect(renderer.root.findByProps({testID: 'fake-line-count'})
      .props.children).toBe('1');
  } finally {
    clock.mockRestore();
    act(() => renderer.unmount());
  }
});


test('in-place cashier role downgrade revokes basket native callbacks before rerender', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const callback = (id: string) => renderer.root
    .findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!.props.onPress;
  const press = (id: string) => act(() => callback(id)());
  try {
    press('fake-login');
    const downgrade = callback('fake-role-auditor');
    press('fake-select-store');
    press('nav-operations');
    press('fake-add');
    expect(renderer.root.findByProps({testID: 'fake-line-count'})
      .props.children).toBe('1');
    const oldAdd = callback('fake-add');
    const oldClear = callback('fake-clear');
    const oldUndo = callback('basket-undo-last');
    // A role downgrade can arrive through a reused session/context object
    // before React has an opportunity to hide the cashier route.
    act(() => {downgrade(); oldAdd(); oldClear(); oldUndo();});
    expect(renderer.root.findByProps({testID: 'fake-line-count'})
      .props.children).toBe('1');
    press('nav-home');
    expect(renderer.root.findAllByProps({testID: 'fake-line-count'}))
      .toHaveLength(0);
  } finally {act(() => renderer.unmount());}
});


test('retained navigation events cannot change route after logout, relogin or store replacement', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const callback = (id: string) => renderer.root
    .findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!.props.onPress;
  const press = (id: string) => act(() => callback(id)());
  const visible = (id: string) => renderer.root.findAllByProps({testID: id}).length > 0;
  try {
    const signedOut = callback('nav-operations');
    press('fake-login');
    press('fake-select-store');
    act(() => signedOut());
    expect(visible('screen-home')).toBe(true);
    const previousPrice = callback('nav-price-lookup');
    const previousOperations = callback('nav-operations');
    act(() => {
      callback('fake-logout')();
      previousPrice();
      previousOperations();
    });
    expect(visible('screen-home')).toBe(true);
    press('fake-login');
    press('fake-select-store');
    act(() => {previousPrice(); previousOperations();});
    expect(visible('screen-home')).toBe(true);
    const previousStore = callback('nav-operations');
    press('fake-select-other-store');
    act(() => previousStore());
    expect(visible('screen-home')).toBe(true);
    press('nav-operations');
    expect(visible('screen-operations')).toBe(true);
    press('nav-home');
    expect(visible('screen-home')).toBe(true);
  } finally {act(() => renderer.unmount());}
});

test('first route transition retires other retained navigation handlers in the same batch', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
  const callback = (id: string) => renderer.root
    .findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!.props.onPress;
  const press = (id: string) => act(() => callback(id)());
  const visible = (id: string) => renderer.root.findAllByProps({testID: id}).length > 0;
  try {
    press('fake-login');
    press('fake-select-store');
    const oldPrice = callback('nav-price-lookup');
    act(() => {callback('nav-operations')(); oldPrice();});
    expect(visible('screen-operations')).toBe(true);
    expect(visible('screen-price-lookup')).toBe(false);
    press('nav-price-lookup');
    expect(visible('screen-price-lookup')).toBe(true);
    act(() => oldPrice());
    press('nav-home');
    expect(visible('screen-home')).toBe(true);
    act(() => oldPrice());
    expect(visible('screen-home')).toBe(true);
  } finally {act(() => renderer.unmount());}
});

test.each(['role', 'expiry'] as const)(
  'navigation rechecks current %s before opening an operational route',
  revoked => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<PosAppShell/>);});
    const callback = (id: string) => renderer.root
      .findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!.props.onPress;
    const press = (id: string) => act(() => callback(id)());
    const clock = jest.spyOn(Date, 'now');
    try {
      clock.mockReturnValue(Date.parse('2090-01-01T00:00:00Z'));
      press('fake-login');
      const downgrade = callback('fake-role-auditor');
      press('fake-select-store');
      press('nav-operations');
      const oldPrice = callback('nav-price-lookup');
      act(() => {
        if (revoked === 'role') downgrade();
        else clock.mockReturnValue(Date.parse('2100-01-01T00:00:00Z'));
        oldPrice();
      });
      expect(renderer.root.findAllByProps({testID: 'screen-home'}).length).toBeGreaterThan(0);
      expect(renderer.root.findAllByProps({testID: 'screen-price-lookup'})).toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'screen-operations'})).toHaveLength(0);
    } finally {
      clock.mockRestore();
      act(() => renderer.unmount());
    }
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
