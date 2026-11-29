import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CashierHandheldDock from '../src/features/cashier/CashierHandheldDock';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

const privateLines = [
  {barcode: '8690000000012', stockCode: 'SKU-12', description: 'Private test item', quantity: 2},
  {barcode: '8690000000036', stockCode: 'SKU-36', description: 'Other test item', quantity: 3},
];

test.each(['light', 'dark'] as const)(
  'handheld Kasa dock is unpriced, accessible and permanently checkout-disabled (%s)',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierHandheldDock
          palette={getPosPalette(scheme)}
          scoped={true}
          lines={privateLines}
        />,
      );
    });

    expect(renderer.root.findByProps({testID: 'cashier-handheld-dock'}))
      .toBeDefined();
    expect(renderer.root.findByProps({testID: 'cashier-line-count'})
      .props.children).toEqual(['Ürün satırı: ', 2]);
    expect(renderer.root.findByProps({testID: 'cashier-quantity-count'})
      .props.children).toEqual(['Toplam adet: ', 5]);

    const amount = renderer.root.findByProps({testID: 'cashier-amount-unavailable'});
    expect(amount.props.children).toBe('Ödenecek tutar: Kullanılamıyor');
    expect(amount.props.accessibilityLabel).toMatch(/Fiyat, KDV, stok ve terminal/);
    expect(amount.props.accessibilityLabel).toMatch(/Tahsilat kapalı/);
    expect(amount.props.style.backgroundColor).toBe(getPosPalette(scheme).cautionSoft);
    expect(amount.props.style.color).toBe(getPosPalette(scheme).caution);

    const payment = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
      .find(node => node.props.accessibilityRole === 'button');
    expect(payment).toBeDefined();
    expect(payment?.props.disabled).toBe(true);
    expect(payment?.props.accessibilityState).toEqual({disabled: true});
    expect(payment?.props.onPress).toBeUndefined();
    expect(payment?.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
    expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);

    const json = JSON.stringify(renderer.toJSON());
    expect(json.split('"testID":"cashier-amount-unavailable"').length - 1).toBe(1);
    expect(json.split('"testID":"cashier-payment-disabled"').length - 1).toBe(1);
    expect(json).not.toContain('₺');
    expect(json).not.toContain('Ödeme onaylandı');
    act(() => renderer.unmount());
  },
);

test('unscoped dock hides old product identities and quantity after store/logout change', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierHandheldDock
        palette={getPosPalette('light')}
        scoped={false}
        lines={privateLines}
      />,
    );
  });

  expect(renderer.root.findByProps({testID: 'cashier-line-count'})
    .props.children).toEqual(['Ürün satırı: ', 0]);
  expect(renderer.root.findByProps({testID: 'cashier-quantity-count'})
    .props.children).toEqual(['Toplam adet: ', 0]);
  expect(JSON.stringify(renderer.toJSON())).not.toContain('Private test item');
  expect(JSON.stringify(renderer.toJSON())).not.toContain('8690000000012');
  expect(JSON.stringify(renderer.toJSON())).not.toContain('SKU-12');
  const payment = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
    .find(node => node.props.accessibilityRole === 'button');
  expect(payment?.props.disabled).toBe(true);
  act(() => renderer.unmount());
});

test('a visible scoped quantity change reads the same basket, never a local dock state', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierHandheldDock
        palette={getPosPalette('dark')}
        scoped={true}
        lines={privateLines}
      />,
    );
  });
  act(() => {
    renderer.update(
      <CashierHandheldDock
        palette={getPosPalette('dark')}
        scoped={true}
        lines={[{...privateLines[0], quantity: 1}]}
      />,
    );
  });
  expect(renderer.root.findByProps({testID: 'cashier-quantity-count'})
    .props.children).toEqual(['Toplam adet: ', 1]);
  expect(renderer.root.findByProps({testID: 'cashier-line-count'})
    .props.children).toEqual(['Ürün satırı: ', 1]);
  act(() => renderer.unmount());
});
