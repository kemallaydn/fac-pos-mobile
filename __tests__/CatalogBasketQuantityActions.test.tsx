import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogBasketQuantityActions from '../src/features/catalog/CatalogBasketQuantityActions';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

const id = '0869000000001';
const line = {barcode: id, stockCode: 'SKU-01', description: 'Süt 1 L', quantity: 3};

function mount(quantity: number, scheme: 'light' | 'dark' = 'light') {
  const onQuantity = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <CatalogBasketQuantityActions
      line={{...line, quantity}} palette={getPosPalette(scheme)}
      onQuantity={onQuantity}/>,
  );});
  const button = (action: string) => renderer.root.findAllByProps({
    testID: 'basket-' + action + '-' + id,
  }).find(node => node.props.accessibilityRole === 'button')!;
  return {renderer, onQuantity, button};
}

test.each(['light', 'dark'] as const)(
  '%s: stateless quantity actions retain native ID, accessible label and 56dp',
  scheme => {
    const a = mount(3, scheme);
    try {
      expect(a.renderer.root.findAllByProps({
        testID: 'basket-quantity-actions-' + id,
      }).length).toBeGreaterThan(0);
      for (const action of ['minus', 'plus', 'remove']) {
        const node = a.button(action);
        expect(node.props.accessibilityRole).toBe('button');
        const s = Array.isArray(node.props.style)
          ? node.props.style[0] : node.props.style;
        expect(s.minHeight).toBe(layoutTokens.minTouchTarget);
      }
      expect(a.button('minus').props.accessibilityLabel)
        .toBe('Süt 1 L adedi azalt, mevcut adet 3');
      expect(a.button('plus').props.accessibilityLabel)
        .toBe('Süt 1 L adedi artır, mevcut adet 3');
      expect(a.button('remove').props.accessibilityLabel)
        .toBe('Süt 1 L ürününü listeden kaldır');
      expect(a.button('remove').props.accessibilityHint)
        .toContain('kayıtlı satışı veya ödemeyi iptal etmez');
      expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
      expect(JSON.stringify(a.renderer.toJSON())).not.toContain('Ödenecek tutar');
      expect(a.renderer.root.findAllByProps({
        accessibilityLabel: 'Süt 1 L, adet 3',
      }).length).toBeGreaterThan(0);
      act(() => {a.button('plus').props.onPress();});
      act(() => {a.button('minus').props.onPress();});
      act(() => {a.button('remove').props.onPress();});
      expect(a.onQuantity.mock.calls).toEqual([[id, 4], [id, 2], [id, 0]]);
    } finally {act(() => a.renderer.unmount());}
  },
);

test('quantity boundary 1 announces removal; maximum 999 disables only increment', () => {
  const one = mount(1);
  try {
    expect(one.button('minus').props.accessibilityLabel)
      .toBe('Süt 1 L son adedi kaldır, ürünü listeden sil');
    act(() => {one.button('minus').props.onPress();});
    expect(one.onQuantity).toHaveBeenCalledWith(id, 0);
  } finally {act(() => one.renderer.unmount());}
  const max = mount(999, 'dark');
  try {
    expect(max.button('plus').props.disabled).toBe(true);
    expect(max.button('plus').props.accessibilityState).toEqual({disabled: true});
    expect(max.button('minus').props.disabled).not.toBe(true);
    act(() => {max.button('remove').props.onPress();});
    expect(max.onQuantity).toHaveBeenCalledWith(id, 0);
  } finally {act(() => max.renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: a stale press on the disabled 999-plus control never emits 1000',
  scheme => {
    const nearMax = mount(998, scheme);
    try {
      expect(nearMax.button('plus').props.disabled).toBe(false);
      act(() => {nearMax.button('plus').props.onPress();});
      expect(nearMax.onQuantity).toHaveBeenCalledTimes(1);
      expect(nearMax.onQuantity).toHaveBeenCalledWith(id, 999);
    } finally {act(() => nearMax.renderer.unmount());}

    const atMax = mount(999, scheme);
    try {
      const plus = atMax.button('plus');
      expect(plus.props.disabled).toBe(true);
      expect(plus.props.accessibilityState).toEqual({disabled: true});
      // A React TestRenderer call can invoke onPress despite native disabled.
      // Defensive source logic must not dispatch an invalid 1000 count.
      act(() => {plus.props.onPress();});
      expect(atMax.onQuantity).not.toHaveBeenCalled();
      act(() => {atMax.button('minus').props.onPress();});
      expect(atMax.onQuantity).toHaveBeenCalledWith(id, 998);
    } finally {act(() => atMax.renderer.unmount());}
  },
);
