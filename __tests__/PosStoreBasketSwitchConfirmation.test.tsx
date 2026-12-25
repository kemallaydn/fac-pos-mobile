import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosSessionPanel from '../src/features/session/PosSessionPanel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

const userId = 'e2210a71-ebfb-4960-bded-2dac1939d8da';
const merchantId = '65026bec-68c4-4799-8976-53769347a279';
const storeAId = 'b5c4d21b-61db-45ef-a9e3-2acd07603c8f';
const storeBId = '75b4e389-c855-42e9-a3b1-b2d80e62c3b4';
const storeCId = '4d892b99-a541-47dc-936c-a1965f83a223';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_AUTH_NOT_VISIBLE',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Sunucu Market', role: 'CASHIER',
    stores: [
      {id: storeAId, name: 'Merkez', code: 'A'},
      {id: storeBId, name: 'Şube', code: 'B'},
      {id: storeCId, name: 'Yeni Şube', code: 'C'},
    ],
  }]},
};
const storeA: PosStoreSelection = {
  merchantId, storeId: storeAId,
  merchantName: 'Sahte etiket', storeName: 'Sahte isim',
};

function mount(hasUnpricedBasket: boolean, scheme: 'light' | 'dark' = 'light') {
  const onSelect = jest.fn();
  const props = {
    palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
    session, selectedStore: storeA, hasUnpricedBasket,
    onAuthenticated: jest.fn(), onLocalLogout: jest.fn(), onSelect,
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosSessionPanel {...props}/>);});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function');
  const press = (id: string) => {
    const node = button(id);
    expect(node).toBeDefined();
    act(() => {node!.props.onPress();});
  };
  return {renderer, props, onSelect, button, press};
}

test.each(['light', 'dark'] as const)(
  '%s: selecting the current store is idempotent even with an unpriced basket',
  scheme => {
    const a = mount(true, scheme);
    try {
      a.press('store-' + storeAId);
      expect(a.onSelect).not.toHaveBeenCalled();
      expect(a.button('store-switch-basket-confirm')).toBeUndefined();
      const checked = a.button('store-' + storeAId)!;
      expect(checked.props.accessibilityRole).toBe('radio');
      expect(checked.props.accessibilityState).toEqual({checked: true});
    } finally {act(() => a.renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: nonempty basket needs accessible store-switch confirm, cancel and single accept',
  scheme => {
    const a = mount(true, scheme);
    try {
      a.press('store-' + storeBId);
      expect(a.onSelect).not.toHaveBeenCalled();
      const warning = a.renderer.root.findAllByProps({
        testID: 'store-switch-basket-confirmation',
      });
      expect(warning.some(node =>
        node.props.accessibilityLiveRegion === 'polite')).toBe(true);
      const serialized = JSON.stringify(a.renderer.toJSON());
      expect(serialized).toContain('Sunucu Market / Şube');
      expect(serialized).not.toContain('Sahte etiket /');
      expect(serialized).not.toContain('TEST_AUTH_NOT_VISIBLE');
      for (const id of ['store-switch-basket-cancel', 'store-switch-basket-confirm']) {
        const action = a.button(id)!;
        expect(action.props.accessibilityRole).toBe('button');
        expect(action.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      }
      a.press('store-switch-basket-cancel');
      expect(a.onSelect).not.toHaveBeenCalled();
      expect(a.button('store-switch-basket-confirm')).toBeUndefined();

      a.press('store-' + storeBId);
      const confirm = a.button('store-switch-basket-confirm')!;
      act(() => {confirm.props.onPress(); confirm.props.onPress();});
      expect(a.onSelect).toHaveBeenCalledTimes(1);
      expect(a.onSelect).toHaveBeenCalledWith({
        merchantId, storeId: storeBId, merchantName: 'Sunucu Market',
        storeName: 'Şube',
      });
      expect(a.button('store-switch-basket-confirm')).toBeUndefined();
    } finally {act(() => a.renderer.unmount());}
  },
);

test('empty identity basket permits immediate different authorized store selection', () => {
  const a = mount(false);
  try {
    a.press('store-' + storeBId);
    expect(a.onSelect).toHaveBeenCalledTimes(1);
    expect(a.button('store-switch-basket-confirm')).toBeUndefined();
  } finally {act(() => a.renderer.unmount());}
});

test('old confirmation is revoked on session change or basket reset', () => {
  const a = mount(true);
  try {
    a.press('store-' + storeBId);
    const stalePress = a.button('store-switch-basket-confirm')!.props.onPress;
    act(() => {a.renderer.update(
      <PosSessionPanel {...a.props} session={{...session}}/>,
    );});
    act(() => {stalePress();});
    expect(a.onSelect).not.toHaveBeenCalled();
    expect(a.button('store-switch-basket-confirm')).toBeUndefined();

    a.press('store-' + storeBId);
    const previousPress = a.button('store-switch-basket-confirm')!.props.onPress;
    act(() => {a.renderer.update(
      <PosSessionPanel {...a.props} hasUnpricedBasket={false}/>,
    );});
    act(() => {previousPress();});
    expect(a.onSelect).not.toHaveBeenCalled();
    expect(a.button('store-switch-basket-confirm')).toBeUndefined();

    a.press('store-' + storeBId);
    expect(a.onSelect).toHaveBeenCalledTimes(1);
  } finally {act(() => a.renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: stale B confirm/cancel cannot accept or dismiss a newer C store choice',
  scheme => {
    const a = mount(true, scheme);
    try {
      a.press('store-' + storeBId);
      const oldConfirm = a.button('store-switch-basket-confirm')!.props.onPress;
      const oldCancel = a.button('store-switch-basket-cancel')!.props.onPress;
      a.press('store-' + storeCId);
      expect(JSON.stringify(a.renderer.toJSON())).toContain('Sunucu Market / Yeni Şube');

      act(() => {oldConfirm(); oldCancel();});
      expect(a.onSelect).not.toHaveBeenCalled();
      expect(a.button('store-switch-basket-confirm')).toBeDefined();
      expect(JSON.stringify(a.renderer.toJSON())).toContain('Sunucu Market / Yeni Şube');

      a.press('store-switch-basket-confirm');
      expect(a.onSelect).toHaveBeenCalledTimes(1);
      expect(a.onSelect).toHaveBeenCalledWith({
        merchantId, storeId: storeCId, merchantName: 'Sunucu Market',
        storeName: 'Yeni Şube',
      });
      expect(a.button('store-switch-basket-confirm')).toBeUndefined();
    } finally {act(() => a.renderer.unmount());}
  },
);

test('a canceled B intent cannot act on a newly opened B intent', () => {
  const a = mount(true);
  try {
    a.press('store-' + storeBId);
    const oldConfirm = a.button('store-switch-basket-confirm')!.props.onPress;
    const oldCancel = a.button('store-switch-basket-cancel')!.props.onPress;
    a.press('store-switch-basket-cancel');
    a.press('store-' + storeBId);

    act(() => {oldConfirm(); oldCancel();});
    expect(a.onSelect).not.toHaveBeenCalled();
    expect(a.button('store-switch-basket-confirm')).toBeDefined();
    a.press('store-switch-basket-confirm');
    expect(a.onSelect).toHaveBeenCalledTimes(1);
  } finally {act(() => a.renderer.unmount());}
});


test.each(['light','dark'] as const)(
  '%s old empty-basket store choice cannot skip current confirmation', scheme => {
    const a = mount(false, scheme);
    try {
      const stale = a.button('store-' + storeBId)!.props.onPress;
      act(() => {a.renderer.update(<PosSessionPanel {...a.props} hasUnpricedBasket/>);});
      act(() => {stale();});
      expect(a.onSelect).not.toHaveBeenCalled();
      expect(a.button('store-switch-basket-confirm')).toBeUndefined();
      a.press('store-' + storeBId);
      expect(a.onSelect).not.toHaveBeenCalled();
      a.press('store-switch-basket-confirm');
      expect(a.onSelect).toHaveBeenCalledTimes(1);
    } finally {act(() => a.renderer.unmount());}
  },
);

test('store choice from first A cannot revive after session A-B-A', () => {
  const a = mount(false);
  try {
    const stale = a.button('store-' + storeBId)!.props.onPress;
    act(() => {a.renderer.update(<PosSessionPanel {...a.props} session={{...session}}/>);});
    act(() => {a.renderer.update(<PosSessionPanel {...a.props}/>);});
    act(() => {stale();});
    expect(a.onSelect).not.toHaveBeenCalled();
    a.press('store-' + storeBId);
    expect(a.onSelect).toHaveBeenCalledTimes(1);
  } finally {act(() => a.renderer.unmount());}
});


test('in-place bearer replacement cannot authorize earlier store choice', () => {
  const a = mount(false);
  const mutable = session as PosSessionSnapshot & {accessToken:string};
  const original = mutable.accessToken;
  try {
    const stale = a.button('store-' + storeBId)!.props.onPress;
    mutable.accessToken = 'replacement-before-render';
    act(() => {stale();});
    expect(a.onSelect).not.toHaveBeenCalled();
  } finally {mutable.accessToken = original; act(() => a.renderer.unmount());}
});
