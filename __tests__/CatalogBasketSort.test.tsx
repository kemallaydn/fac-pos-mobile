import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';

const rows = [
  {barcode: '0869000000002', stockCode: 'SKU-2', description: 'İçecek', quantity: 2},
  {barcode: '0869000000001', stockCode: 'SKU-1', description: 'Çikolata', quantity: 8},
  {barcode: '0869000000003', stockCode: 'SKU-3', description: 'Işık', quantity: 8},
];

test('cashier sorts the visible basket without changing identity, quantities or server draft', () => {
  const onQuantity = jest.fn();
  const onClear = jest.fn();
  const onReplace = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('light')} baseUrl="https://pos.example.test"
        session={null} selectedStore={null} lines={rows}
        onAdd={jest.fn()} onBatchAdd={jest.fn()} onQuantity={onQuantity}
        onClear={onClear} onReplace={onReplace}
      />,
    );
  });
  // RN's test renderer can expose both a styled View and its host View
  // with the same testID. Count logical basket rows, not renderer layers.
  const keys = () => [...new Set(renderer.root
    .findAll(node => typeof node.props.testID === 'string' &&
      node.props.testID.startsWith('basket-line-'))
    .map(node => node.props.testID as string))];
  const click = (id: string) => {
    const button = renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function');
    expect(button).toBeDefined();
    act(() => {button!.props.onPress();});
  };

  expect(keys()).toEqual(rows.map(line => 'basket-line-' + line.barcode));
  click('basket-sort-name');
  expect(keys()).toEqual([
    'basket-line-0869000000001', 'basket-line-0869000000003',
    'basket-line-0869000000002',
  ]);
  expect(renderer.root.findAllByProps({testID: 'basket-sort-name'})
    .find(node => node.props.accessibilityRole === 'radio')!
    .props.accessibilityState.selected).toBe(true);
  click('basket-sort-quantity');
  expect(keys()).toEqual([
    'basket-line-0869000000001', 'basket-line-0869000000003',
    'basket-line-0869000000002',
  ]);
  act(() => {
    renderer.root.findByProps({testID: 'basket-search-input'})
      .props.onChangeText('SKU-2');
  });
  expect(keys()).toEqual(['basket-line-0869000000002']);
  click('basket-sort-entered');
  expect(keys()).toEqual(['basket-line-0869000000002']);
  expect(rows.map(line => line.quantity)).toEqual([2, 8, 8]);
  expect(onQuantity).not.toHaveBeenCalled();
  expect(onClear).not.toHaveBeenCalled();
  expect(onReplace).not.toHaveBeenCalled();
  act(() => renderer.unmount());
});
