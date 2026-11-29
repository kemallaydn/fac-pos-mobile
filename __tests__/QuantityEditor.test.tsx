import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import QuantityEditor from '../src/features/catalog/QuantityEditor';
import {getPosPalette} from '../src/design-system/posTheme';

const barcode = '0869000000001';

function setup(quantity = 1) {
  const onQuantity = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const view = (n: number) => <QuantityEditor
    palette={getPosPalette('light')} barcode={barcode} description="Ürün"
    quantity={n} onQuantity={onQuantity}
  />;
  act(() => {renderer = ReactTestRenderer.create(view(quantity));});
  function input() {
    return renderer.root.findByProps({testID: 'basket-qty-input-' + barcode});
  }
  function apply() {
    return renderer.root.findAllByProps({testID: 'basket-qty-apply-' + barcode})
      .find(node => typeof node.props.onPress === 'function')!;
  }
  return {renderer, input, apply, onQuantity, update: (n: number) => {
    act(() => {renderer.update(view(n));});
  }};
}

test('cashier can enter 40 directly instead of tapping plus 39 times', () => {
  const v = setup();
  expect(v.input().props.keyboardType).toBe('number-pad');
  expect(v.input().props.maxLength).toBe(3);
  act(() => {v.input().props.onChangeText('40');});
  expect(v.input().props.value).toBe('40');
  act(() => {v.apply().props.onPress();});
  expect(v.onQuantity).toHaveBeenCalledTimes(1);
  expect(v.onQuantity).toHaveBeenCalledWith(40);
  v.update(40);
  expect(v.input().props.value).toBe('40');
  act(() => v.renderer.unmount());
});

test('a committed external plus/minus quantity synchronizes the input', () => {
  const v = setup(2);
  v.update(3);
  expect(v.input().props.value).toBe('3');
  act(() => {v.apply().props.onPress();});
  expect(v.onQuantity).not.toHaveBeenCalled();
  act(() => v.renderer.unmount());
});

test('zero, empty, negative, decimal and oversized values cannot be committed', () => {
  const v = setup(7);
  for (const invalid of ['0', '', '-4', '1.5', '1000', 'ab2']) {
    act(() => {v.input().props.onChangeText(invalid);});
    act(() => {v.apply().props.onPress();});
    expect(v.onQuantity).not.toHaveBeenCalled();
    // An invalid keyboard paste is refused; valid-looking 0/empty shows a warning.
  }
  act(() => {v.input().props.onChangeText('999');});
  act(() => {v.input().props.onSubmitEditing();});
  expect(v.onQuantity).toHaveBeenCalledTimes(1);
  expect(v.onQuantity).toHaveBeenCalledWith(999);
  act(() => v.renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: invalid quantity announces product context while preserving 1..999 bound',
  scheme => {
    const onQuantity = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <QuantityEditor palette={getPosPalette(scheme)} barcode={barcode}
        description="Uzun Ürün Adı" quantity={7} onQuantity={onQuantity} />,
    );});
    const input = () => renderer.root.findByProps({testID: 'basket-qty-input-' + barcode});
    const apply = () => renderer.root.findAllByProps({testID: 'basket-qty-apply-' + barcode})
      .find(node => typeof node.props.onPress === 'function')!;
    const warnings = () => renderer.root.findAllByProps({testID: 'basket-qty-warning-' + barcode});
    try {
      act(() => {input().props.onChangeText('0');});
      // Flush controlled input state before pressing Apply.
      act(() => {apply().props.onPress();});
      // Renderer can expose both the RN Text wrapper and its native host node.
      // Assert the announcement exists, not an implementation-specific node count.
      expect(warnings().length).toBeGreaterThan(0);
      expect(warnings()[0].props.children).toBe('Adet 1 ile 999 arasında olmalı.');
      expect(warnings()[0].props.accessibilityLabel)
        .toBe('Uzun Ürün Adı: Adet 1 ile 999 arasında olmalı.');
      expect(warnings()[0].props.accessibilityLiveRegion).toBe('polite');
      expect(warnings()[0].props.accessibilityRole).toBe('alert');
      expect(onQuantity).not.toHaveBeenCalled();
      act(() => {input().props.onChangeText('12');});
      expect(warnings()).toHaveLength(0);
      act(() => {apply().props.onPress();});
      expect(onQuantity).toHaveBeenCalledTimes(1);
      expect(onQuantity).toHaveBeenCalledWith(12);
    } finally {act(() => renderer.unmount());}
  },
);
