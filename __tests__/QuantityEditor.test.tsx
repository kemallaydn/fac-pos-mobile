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
