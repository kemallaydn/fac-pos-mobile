import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import CashierOverview from '../src/features/cashier/CashierOverview';
import {getPosPalette} from '../src/design-system/posTheme';

const sampleLines = [
  {barcode: '8690000000012', stockCode: 'A', description: 'Su', quantity: 2},
  {barcode: '8690000000029', stockCode: 'B', description: 'Meyve', quantity: 3},
];

test.each([false, true])(
  'cashier summary stays identity-only and checkout-disabled on tablet=%s',
  tablet => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierOverview
          lines={sampleLines}
          palette={getPosPalette(tablet ? 'dark' : 'light')}
          tablet={tablet}
          scoped={true}
        />,
      );
    });
    expect(renderer.root.findByProps({testID: 'cashier-line-count'}).props.children)
      .toEqual(['Ürün satırı: ', 2]);
    expect(renderer.root.findByProps({testID: 'cashier-quantity-count'}).props.children)
      .toEqual(['Toplam adet: ', 5]);
    expect(renderer.root.findByProps({testID: 'cashier-amount-unavailable'}))
      .toBeDefined();
    expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000029'}))
      .toBeDefined();
    expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000012'}))
      .toBeDefined();
    expect(renderer.root.findAllByProps({testID: 'cashier-recent-empty'}))
      .toEqual([]);
    // Target the native Pressable, not the reusable composite wrapper.
    const payment = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
      .find(node => node.props.accessibilityRole === 'button');
    expect(payment).toBeDefined();
    expect(payment!.props.disabled).toBe(true);
    expect(payment!.props.accessibilityState).toEqual({disabled: true});
    expect(payment!.props.onPress).toBeUndefined();
    act(() => renderer.unmount());
  },
);

test('an empty or signed-out basket never shows fake money or an enabled payment action', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierOverview
        lines={[]}
        palette={getPosPalette('light')}
        tablet={false}
        scoped={false}
      />,
    );
  });
  expect(renderer.root.findByProps({testID: 'cashier-quantity-count'}).props.children)
    .toEqual(['Toplam adet: ', 0]);
  expect(renderer.root.findByProps({testID: 'cashier-payment-disabled'}).props.disabled)
    .toBe(true);
  expect(renderer.root.findByProps({testID: 'cashier-recent-empty'}).props.children)
    .toMatch(/yetkili mağaza/);
  act(() => renderer.unmount());
});

test('unscoped overview never renders stale product identities', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierOverview lines={sampleLines} palette={getPosPalette('light')}
        tablet={true} scoped={false} />,
    );
  });
  expect(renderer.root.findAllByProps({testID: 'cashier-recent-8690000000012'}))
    .toEqual([]);
  expect(renderer.root.findAllByProps({testID: 'cashier-recent-8690000000029'}))
    .toEqual([]);
  expect(renderer.root.findByProps({testID: 'cashier-recent-empty'}).props.children)
    .toMatch(/yetkili mağaza/);
  expect(renderer.root.findByProps({testID: 'cashier-line-count'}).props.children)
    .toEqual(['Ürün satırı: ', 0]);
  expect(renderer.root.findByProps({testID: 'cashier-quantity-count'}).props.children)
    .toEqual(['Toplam adet: ', 0]);
  expect(renderer.root.findByProps({testID: 'cashier-payment-disabled'}).props.disabled)
    .toBe(true);
  act(() => renderer.unmount());
});

test.each([true, false])(
  'phone recent-only panel preserves identities only for authorized store (scoped=%s)',
  scoped => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierOverview
          lines={sampleLines}
          palette={getPosPalette(scoped ? 'light' : 'dark')}
          tablet={false}
          scoped={scoped}
          variant="recent-only"
        />,
      );
    });
    const json = JSON.stringify(renderer.toJSON());
    expect(json.split('"testID":"cashier-recent-group"').length - 1).toBe(1);
    expect(json.split('"testID":"cashier-payment-disabled"').length - 1).toBe(0);
    expect(json.split('"testID":"cashier-amount-unavailable"').length - 1).toBe(0);
    expect(json.split('"testID":"cashier-quantity-count"').length - 1).toBe(0);
    expect(json.split('"testID":"cashier-line-count"').length - 1).toBe(0);
    if (scoped) {
      expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000012'}))
        .toBeDefined();
      expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000029'}))
        .toBeDefined();
    } else {
      expect(renderer.root.findAllByProps({testID: 'cashier-recent-8690000000012'}))
        .toHaveLength(0);
      expect(renderer.root.findByProps({testID: 'cashier-recent-empty'})
        .props.children).toMatch(/yetkili mağaza/);
      expect(json).not.toContain('8690000000012');
      expect(json).not.toContain('Meyve');
    }
    act(() => renderer.unmount());
  },
);


test.each(['light', 'dark'] as const)('recent identity has complete TalkBack label in %s', theme => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const description = 'Uzun ürün açıklaması tam olarak okunmalı';
  act(() => {renderer = ReactTestRenderer.create(
    <CashierOverview tablet={true} scoped={true} palette={getPosPalette(theme)}
      lines={[{barcode: '8690000000012', stockCode: 'X', description, quantity: 8}]} />,
  );});
  const item = renderer.root.findByProps({testID: 'cashier-recent-8690000000012'});
  expect(item.props.accessible).toBe(true);
  expect(item.props.accessibilityLabel).toBe(
    description + ', adet 8, barkod 8690000000012. Fiyat doğrulanmadı.');
  expect(renderer.root.findByProps({testID: 'cashier-payment-disabled'}).props.disabled).toBe(true);
  act(() => renderer.unmount());
});


test.each([['light', true, 'full'], ['dark', false, 'recent-only']] as const)(
  '%s phone/tablet %s recent items allow unlimited visible text lines',
  (theme, tablet, variant) => {
    const description = 'Uzun ürün açıklaması küçük ekranda ve büyütülmüş yazıda kesilmemeli';
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => { renderer = ReactTestRenderer.create(
      <CashierOverview tablet={tablet} scoped={true} variant={variant}
        palette={getPosPalette(theme)}
        lines={[{barcode: '8690000000012', stockCode: 'UZUN-KOD', description, quantity: 8}]} />,
    ); });
    const row = renderer.root.findByProps({testID: 'cashier-recent-8690000000012'});
    const labels = row.findAllByType(Text);
    expect(labels).toHaveLength(2);
    expect(labels.every(label => label.props.numberOfLines === undefined)).toBe(true);
    expect(labels[0].props.children).toBe(description);
    expect(labels[1].props.children).toBe('Adet: 8 · Barkod: 8690000000012');
    expect(row.props.accessibilityLabel).toContain(description);
    expect(row.props.accessibilityLabel).toContain('Fiyat doğrulanmadı');
    const json = JSON.stringify(renderer.toJSON());
    expect(json).not.toContain('Ödeme onaylandı');
    expect(json).not.toContain('₺');
    if (variant === 'full') {
      expect(renderer.root.findByProps({testID: 'cashier-payment-disabled'}).props.disabled).toBe(true);
    } else {
      expect(renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})).toHaveLength(0);
    }
    act(() => renderer.unmount());
  },
);
