import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import CashierIdentityDraftStatusHeader, {
  identityListStatus,
} from '../src/features/cashier/CashierIdentityDraftStatusHeader';
import CashierWorkspace from '../src/features/cashier/CashierWorkspace';
import {getPosPalette} from '../src/design-system/posTheme';

const lines = [
  {barcode: '0869000000001', stockCode: 'SKU-PRIVATE-1',
    description: 'Private stored product', quantity: 2},
  {barcode: '0869000000002', stockCode: 'SKU-PRIVATE-2',
    description: 'Sensitive second product', quantity: 3},
];

test('pure list state never treats a local identity list as an authenticated sale', () => {
  expect(identityListStatus(false, lines)).toBe('SCOPE_REQUIRED');
  expect(identityListStatus(false, [])).toBe('SCOPE_REQUIRED');
  expect(identityListStatus(true, [])).toBe('EMPTY');
  expect(identityListStatus(true, lines)).toBe('LOCAL_ONLY');
});

test.each(['light', 'dark'] as const)(
  '%s: nonempty scoped local basket is visibly temporary, unpriced and not a sale',
  color => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierIdentityDraftStatusHeader
          palette={getPosPalette(color)} lines={lines} scoped={true}/>,
      );
    });
    const label = renderer.root.findByProps({testID: 'cashier-draft-status-label'});
    expect(label.props.children).toBe('GEÇİCİ ÜRÜN LİSTESİ');
    expect(label.props.accessibilityRole).toBe('text');
    expect(renderer.root.findByProps({
      testID: 'cashier-draft-status-heading',
    }).props.accessibilityRole).toBe('header');
    expect(renderer.root.findByProps({
      testID: 'cashier-draft-sale-unstarted',
    }).props.children).toBe('Satış başlatılmadı · Ödeme kapalı');
    const json = JSON.stringify(renderer.toJSON());
    expect(json).toContain('Kalıcı satış veya taslak kaydı doğrulanmadı');
    expect(json).not.toContain('Private stored product');
    expect(json).not.toContain('SKU-PRIVATE');
    expect(json).not.toContain('0869000000001');
    expect(json).not.toContain('₺');
    expect(json).not.toContain('Satış no:');
    act(() => renderer.unmount());
  },
);

test('unscoped state never renders previous private basket item count or IDs', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierIdentityDraftStatusHeader
        palette={getPosPalette('light')} scoped={false} lines={lines}/>,
    );
  });
  const json = JSON.stringify(renderer.toJSON());
  expect(renderer.root.findByProps({testID: 'cashier-draft-status-label'})
    .props.children).toBe('OTURUM GEREKLİ');
  expect(json).toContain('Önceki ürün listesi gösterilmez');
  expect(json).not.toContain('Private stored product');
  expect(json).not.toContain('SKU-PRIVATE');
  expect(json).not.toContain('0869000000001');
  expect(json).not.toContain('GEÇİCİ ÜRÜN LİSTESİ');
  act(() => renderer.unmount());
});

test('empty list and changed scoped state update without a synthetic document identity', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const palette = getPosPalette('dark');
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierIdentityDraftStatusHeader palette={palette} scoped={true} lines={[]}/>,
    );
  });
  expect(renderer.root.findByProps({testID: 'cashier-draft-status-label'})
    .props.children).toBe('BOŞ ÜRÜN LİSTESİ');
  act(() => {
    renderer.update(
      <CashierIdentityDraftStatusHeader palette={palette} scoped={true} lines={lines}/>,
    );
  });
  expect(renderer.root.findByProps({testID: 'cashier-draft-status-label'})
    .props.children).toBe('GEÇİCİ ÜRÜN LİSTESİ');
  act(() => {
    renderer.update(
      <CashierIdentityDraftStatusHeader palette={palette} scoped={false} lines={lines}/>,
    );
  });
  expect(renderer.root.findByProps({testID: 'cashier-draft-status-label'})
    .props.children).toBe('OTURUM GEREKLİ');
  act(() => renderer.unmount());
});

test.each([
  ['handheld', false, 'recent-only'],
  ['tablet', true, 'full'],
] as const)(
  '%s: one status strip is shared by phone/tablet layout with existing payment guard',
  (_label, tablet, inlineSummaryMode) => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierWorkspace
          palette={getPosPalette('light')}
          viewportWidth={tablet ? 1280 : 390}
          tablet={tablet}
          scoped={true}
          lines={lines}
          inlineSummaryMode={inlineSummaryMode}
          onOpenPriceLookup={jest.fn()}>
          <Text>existing catalog controls</Text>
        </CashierWorkspace>,
      );
    });
    expect(renderer.root.findByProps({testID: 'cashier-workspace'})).toBeDefined();
    const json = JSON.stringify(renderer.toJSON());
    expect(json.split('"testID":"cashier-draft-status-header"').length - 1).toBe(1);
    expect(json).toContain('Satış başlatılmadı · Ödeme kapalı');
    expect(json).toContain('existing catalog controls');
    const count = json.split('"testID":"cashier-payment-disabled"').length - 1;
    expect(count).toBe(tablet ? 1 : 0);
    expect(json.split('"testID":"cashier-amount-unavailable"').length - 1)
      .toBe(tablet ? 1 : 0);
    act(() => renderer.unmount());
  },
);
