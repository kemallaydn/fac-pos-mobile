import React from 'react';
import {Text, View} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CashierWorkspace, {
  getCashierLayoutMode,
} from '../src/features/cashier/CashierWorkspace';
import {getPosPalette} from '../src/design-system/posTheme';

const sampleLines = [
  {barcode: '8690000000012', stockCode: 'SKU-A', description: 'Su', quantity: 2},
];

test.each([
  [390, false, 'handheld'],
  [767, false, 'handheld'],
  [768, true, 'stacked-tablet'],
  [1099, true, 'stacked-tablet'],
  [1100, true, 'split-tablet'],
  [1279, true, 'split-tablet'],
  [1280, true, 'wide-tablet'],
  [1440, true, 'wide-tablet'],
] as const)(
  'cashier layout is %s/%s -> %s without squeezing narrow tablets',
  (width, tablet, mode) => {
    expect(getCashierLayoutMode(width, tablet)).toBe(mode);
  },
);

test('an invalid viewport never grants an untested wide tablet layout', () => {
  expect(getCashierLayoutMode(Number.NaN, true)).toBe('handheld');
  expect(getCashierLayoutMode(Number.POSITIVE_INFINITY, true)).toBe('handheld');
});

test.each([
  {width: 390, tablet: false, mode: 'handheld' as const},
  {width: 1024, tablet: true, mode: 'stacked-tablet' as const},
  {width: 1150, tablet: true, mode: 'split-tablet' as const},
  {width: 1360, tablet: true, mode: 'wide-tablet' as const},
])(
  'cashier $mode layout preserves one catalog, safe overview and no price ($width)',
  ({width, tablet, mode}) => {
    const onOpenPriceLookup = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierWorkspace
          viewportWidth={width}
          tablet={tablet}
          palette={getPosPalette(tablet ? 'dark' : 'light')}
          scoped={false}
          lines={sampleLines}
          onOpenPriceLookup={onOpenPriceLookup}>
          <View testID="catalog-stub"><Text>Barkod ve sepet</Text></View>
        </CashierWorkspace>,
      );
    });
    const workspace = renderer.root.findByProps({testID: 'cashier-workspace'});
    expect(workspace.props.style.flexDirection).toBe(
      mode === 'wide-tablet' || mode === 'split-tablet' ? 'row' : 'column',
    );
    // Count only rendered native nodes; RN test renderer can include both
    // composite and host instances with the same testID.
    const json = JSON.stringify(renderer.toJSON());
    const hostCount = (testID: string) =>
      json.split('"testID":"' + testID + '"').length - 1;
    expect(hostCount('catalog-stub')).toBe(1);
    expect(hostCount('cashier-catalog-column')).toBe(1);
    expect(hostCount('cashier-summary-column')).toBe(1);

    // Scanner/basket always comes before the unavailable totals panel.
    expect(json.indexOf('"testID":"cashier-catalog-column"')).toBeLessThan(
      json.indexOf('"testID":"cashier-summary-column"'),
    );
    expect(renderer.root.findByProps({testID: 'cashier-line-count'})
      .props.children).toEqual(['Ürün satırı: ', 0]);
    expect(renderer.root.findAllByProps({testID: 'cashier-recent-8690000000012'}))
      .toHaveLength(0);
    expect(renderer.root.findAllByProps({testID: 'cashier-amount-unavailable'})
      .length).toBeGreaterThan(0);

    const payment = renderer.root
      .findAllByProps({testID: 'cashier-payment-disabled'})
      .find(node => node.props.accessibilityRole === 'button');
    expect(payment?.props.disabled).toBe(true);
    expect(payment?.props.onPress).toBeUndefined();

    if (mode === 'wide-tablet') {
      expect(hostCount('cashier-shortcuts')).toBe(1);
      expect(renderer.root.findByProps({testID: 'cashier-categories-unavailable'})
        .props.children).toMatch(/henüz bağlı değil/);
      const shortcut = renderer.root
        .findAllByProps({testID: 'cashier-price-lookup-shortcut'})
        .find(node => typeof node.props.onPress === 'function');
      expect(shortcut?.props.accessibilityLabel).toBe('Fiyat Gör ekranına geç');
      act(() => shortcut!.props.onPress());
      expect(onOpenPriceLookup).toHaveBeenCalledTimes(1);
    } else {
      expect(hostCount('cashier-shortcuts')).toBe(0);
      expect(onOpenPriceLookup).not.toHaveBeenCalled();
    }

    act(() => renderer.unmount());
  },
);

test('authorized but unpriced basket shows identities only, without payment', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierWorkspace
        viewportWidth={1360}
        tablet={true}
        palette={getPosPalette('light')}
        scoped={true}
        lines={sampleLines}
        onOpenPriceLookup={jest.fn()}>
        <View testID="catalog-stub"/>
      </CashierWorkspace>,
    );
  });
  expect(renderer.root.findByProps({testID: 'cashier-line-count'})
    .props.children).toEqual(['Ürün satırı: ', 1]);
  expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000012'}))
    .toBeDefined();
  const payment = renderer.root
    .findAllByProps({testID: 'cashier-payment-disabled'})
    .find(node => node.props.accessibilityRole === 'button');
  expect(payment?.props.onPress).toBeUndefined();
  expect(payment?.props.disabled).toBe(true);
  act(() => renderer.unmount());
});

test('AppShell phone keeps recent products inline but moves only payment status into pinned dock', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierWorkspace
        viewportWidth={390}
        tablet={false}
        palette={getPosPalette('light')}
        scoped={false}
        lines={sampleLines}
        inlineSummaryMode="recent-only"
        onOpenPriceLookup={jest.fn()}>
        <View testID="catalog-stub"/>
      </CashierWorkspace>,
    );
  });
  const json = JSON.stringify(renderer.toJSON());
  expect(json.split('"testID":"catalog-stub"').length - 1).toBe(1);
  expect(json.split('"testID":"cashier-catalog-column"').length - 1).toBe(1);
  expect(json.split('"testID":"cashier-summary-column"').length - 1).toBe(1);
  expect(json.split('"testID":"cashier-recent-group"').length - 1).toBe(1);
  expect(json.split('"testID":"cashier-payment-disabled"').length - 1).toBe(0);
  expect(json.split('"testID":"cashier-amount-unavailable"').length - 1).toBe(0);
  expect(json.split('"testID":"cashier-line-count"').length - 1).toBe(0);
  expect(json).not.toContain('8690000000012');
  act(() => renderer.unmount());
});


test.each([
  [1280, 1, 'wide-tablet'],
  [1279, 1, 'split-tablet'],
  [1100, 1, 'split-tablet'],
  [1099, 1, 'stacked-tablet'],
  [1440, 1.2, 'split-tablet'],
  [1280, 1.1, 'split-tablet'],
  [1280, 1.25, 'stacked-tablet'],
  [1440, 1.25, 'stacked-tablet'],
  [1920, 2, 'stacked-tablet'],
  [1280, 2, 'stacked-tablet'],
  [1280, 0.85, 'wide-tablet'],
] as const)(
  'font-scale-aware Kasa: %sdp at %sx yields %s',
  (width, scale, mode) => {
    expect(getCashierLayoutMode(width, true, scale)).toBe(mode);
  },
);

test.each([Number.NaN, Number.POSITIVE_INFINITY, 0, -1])(
  'invalid font scale %s cannot select compressed tablet columns',
  scale => {
    expect(getCashierLayoutMode(1280, true, scale)).toBe('handheld');
  },
);

test.each(['light', 'dark'] as const)(
  '%s: Kasa reflows on 200 percent font size without remounting its catalog or enabling payment',
  scheme => {
    const onOpenPriceLookup = jest.fn();
    const child = <View testID="catalog-stub"><Text>Mevcut barkod</Text></View>;
    const props = {
      viewportWidth: 1440, tablet: true, scoped: true,
      lines: sampleLines, palette: getPosPalette(scheme),
      onOpenPriceLookup,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CashierWorkspace {...props} fontScale={1}>{child}</CashierWorkspace>,
    );});
    const count = (id: string) =>
      JSON.stringify(renderer.toJSON()).split('"testID":"' + id + '"').length - 1;
    const layout = () => renderer.root.findByProps({testID: 'cashier-workspace'});
    try {
      expect(layout().props.style.flexDirection).toBe('row');
      expect(count('cashier-shortcuts')).toBe(1);
      expect(count('catalog-stub')).toBe(1);
      act(() => {renderer.update(
        <CashierWorkspace {...props} fontScale={2}>{child}</CashierWorkspace>,
      );});
      expect(layout().props.style.flexDirection).toBe('column');
      expect(count('cashier-shortcuts')).toBe(0);
      expect(count('catalog-stub')).toBe(1);
      expect(count('cashier-catalog-column')).toBe(1);
      expect(count('cashier-summary-column')).toBe(1);
      expect(renderer.root.findByProps({testID: 'cashier-line-count'})
        .props.children).toEqual(['Ürün satırı: ', 1]);
      expect(renderer.root.findByProps({testID: 'cashier-recent-8690000000012'}))
        .toBeDefined();
      const payment = renderer.root
        .findAllByProps({testID: 'cashier-payment-disabled'})
        .find(node => node.props.accessibilityRole === 'button');
      expect(payment?.props.disabled).toBe(true);
      expect(payment?.props.onPress).toBeUndefined();
      expect(onOpenPriceLookup).not.toHaveBeenCalled();

      // Shrinking Android text again restores the existing reference layout.
      act(() => {renderer.update(
        <CashierWorkspace {...props} fontScale={1}>{child}</CashierWorkspace>,
      );});
      expect(layout().props.style.flexDirection).toBe('row');
      expect(count('cashier-shortcuts')).toBe(1);
      expect(count('catalog-stub')).toBe(1);
    } finally {act(() => renderer.unmount());}
  },
);
