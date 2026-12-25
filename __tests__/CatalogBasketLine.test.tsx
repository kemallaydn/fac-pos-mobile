import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogBasketLine from '../src/features/catalog/CatalogBasketLine';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

const line = {
  barcode: '8690000000012',
  stockCode: 'SKU-12',
  description: 'Su 1 L',
  quantity: 3,
};
const id = line.barcode;

function mount(quantity: number, scheme: 'light' | 'dark' = 'light') {
  const onQuantity = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogBasketLine
        line={{...line, quantity}}
        palette={getPosPalette(scheme)}
        onQuantity={onQuantity}
      />,
    );
  });
  const button = (testID: string) =>
    renderer.root.findAllByProps({testID})
      .find(node => node.props.accessibilityRole === 'button');
  return {renderer, onQuantity, button};
}

test.each(['light', 'dark'] as const)(
  'identity-only basket line keeps native IDs, a11y and 56dp controls (%s)',
  scheme => {
    const {renderer, button} = mount(3, scheme);
    expect(renderer.root.findByProps({testID: 'basket-line-' + id}))
      .toBeDefined();
    expect(renderer.root.findByProps({testID: 'basket-qty-editor-' + id}))
      .toBeDefined();

    for (const action of ['minus', 'plus', 'remove'] as const) {
      const node = button('basket-' + action + '-' + id);
      expect(node).toBeDefined();
      const style = Array.isArray(node!.props.style)
        ? node!.props.style[0] : node!.props.style;
      expect(style.minHeight).toBe(layoutTokens.minTouchTarget);
    }
    expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
    expect(button('basket-minus-' + id)!.props.accessibilityLabel)
      .toBe('Su 1 L adedi azalt, mevcut adet 3');
    expect(button('basket-plus-' + id)!.props.accessibilityLabel)
      .toBe('Su 1 L adedi artır, mevcut adet 3');
    expect(button('basket-remove-' + id)!.props.accessibilityLabel)
      .toBe('Su 1 L ürününü listeden kaldır');
    const json = JSON.stringify(renderer.toJSON());
    expect(json).toContain('Su 1 L');
    expect(json).toContain('SKU-12 · ' + id);
    expect(json).not.toContain('Ödenecek tutar');
    expect(json).not.toContain('Ödeme onaylandı');
    act(() => renderer.unmount());
  },
);

test('plus, minus and remove forward the exact barcode and quantity only', () => {
  const {renderer, onQuantity, button} = mount(3);
  act(() => button('basket-plus-' + id)!.props.onPress());
  act(() => button('basket-minus-' + id)!.props.onPress());
  act(() => button('basket-remove-' + id)!.props.onPress());
  expect(onQuantity.mock.calls).toEqual([
    [id, 4],
    [id, 2],
    [id, 0],
  ]);
  act(() => renderer.unmount());
});

test('maximum quantity 999 disables increasing but leaves removal available', () => {
  const {renderer, onQuantity, button} = mount(999);
  expect(button('basket-plus-' + id)!.props.disabled).toBe(true);
  expect(button('basket-plus-' + id)!.props.accessibilityState)
    .toEqual({disabled: true});
  expect(button('basket-minus-' + id)!.props.disabled).not.toBe(true);
  act(() => button('basket-remove-' + id)!.props.onPress());
  expect(onQuantity).toHaveBeenCalledWith(id, 0);
  act(() => renderer.unmount());
});

test('existing typed quantity editor still updates only its own barcode', () => {
  const {renderer, onQuantity, button} = mount(3);
  const input = renderer.root.findByProps({testID: 'basket-qty-input-' + id});
  expect(input.props.keyboardType).toBe('number-pad');
  expect(input.props.maxLength).toBe(4);
  act(() => input.props.onChangeText('12'));
  act(() => button('basket-qty-apply-' + id)!.props.onPress());
  expect(onQuantity).toHaveBeenCalledTimes(1);
  expect(onQuantity).toHaveBeenCalledWith(id, 12);
  act(() => renderer.unmount());
});


test('last item decrement announces deletion without changing callback', () => {
  const {renderer, onQuantity, button} = mount(1);
  expect(button('basket-minus-' + id)!.props.accessibilityLabel)
    .toBe('Su 1 L son adedi kaldır, ürünü listeden sil');
  act(() => button('basket-minus-' + id)!.props.onPress());
  expect(onQuantity).toHaveBeenCalledWith(id, 0);
  act(() => renderer.unmount());
});

test('live basket line keypad applies only its own barcode',()=>{
  const {renderer,onQuantity,button}=mount(3);
  try {
    act(()=>button('basket-qty-keypad-open-'+id)!.props.onPress());
    act(()=>button('basket-qty-key-'+id+'-2')!.props.onPress());
    act(()=>button('basket-qty-key-'+id+'-5')!.props.onPress());
    act(()=>button('basket-qty-keypad-confirm-'+id)!.props.onPress());
    expect(onQuantity.mock.calls).toEqual([[id,25]]);
  }finally{act(()=>renderer.unmount());}
});
