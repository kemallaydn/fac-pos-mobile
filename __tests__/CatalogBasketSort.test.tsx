import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

const userId = '3970b682-31d8-4a8c-b27c-c3c51d486990';
const merchantId = '20d14630-378d-4cd6-8f65-664930ad817a';
const storeId = '9bb1e6a5-eb2a-486d-9801-5b6ccfb09f10';
const authorizedSession: PosSessionSnapshot = {
  accessToken: 'basket-sort-unit-test',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, code: 'MERKEZ', name: 'Merkez'}],
  }]},
};
const authorizedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
};

const rows = [
  {barcode: '0869000000002', stockCode: 'SKU-2', description: 'İçecek', quantity: 2},
  {barcode: '0869000000001', stockCode: 'SKU-1', description: 'Çikolata', quantity: 8},
  {barcode: '0869000000003', stockCode: 'SKU-3', description: 'Işık', quantity: 8},
];

test.each(['light', 'dark'] as const)('%s: cashier sorts visible basket with checked radio state and no mutations', scheme => {
  const onQuantity = jest.fn();
  const onClear = jest.fn();
  const onReplace = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={authorizedSession} selectedStore={authorizedStore} lines={rows}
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

  const radio = (mode: string) => renderer.root
    .findAllByProps({testID: 'basket-sort-' + mode})
    .find(node => node.props.accessibilityRole === 'radio')!;
  expect(radio('entered').props.accessibilityState).toEqual({checked: true});
  expect(radio('name').props.accessibilityState).toEqual({checked: false});
  expect(radio('quantity').props.accessibilityState).toEqual({checked: false});
  expect(keys()).toEqual(rows.map(line => 'basket-line-' + line.barcode));
  click('basket-sort-name');
  expect(keys()).toEqual([
    'basket-line-0869000000001', 'basket-line-0869000000003',
    'basket-line-0869000000002',
  ]);
  expect(radio('name').props.accessibilityState).toEqual({checked: true});
  expect(radio('entered').props.accessibilityState).toEqual({checked: false});
  click('basket-sort-quantity');
  expect(radio('quantity').props.accessibilityState).toEqual({checked: true});
  expect(radio('name').props.accessibilityState).toEqual({checked: false});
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
  expect(radio('entered').props.accessibilityState).toEqual({checked: true});
  expect(radio('quantity').props.accessibilityState).toEqual({checked: false});
  expect(keys()).toEqual(['basket-line-0869000000002']);
  expect(rows.map(line => line.quantity)).toEqual([2, 8, 8]);
  expect(onQuantity).not.toHaveBeenCalled();
  expect(onClear).not.toHaveBeenCalled();
  expect(onReplace).not.toHaveBeenCalled();
  act(() => renderer.unmount());
});


test('basket input finds ASCII SKU under Turkish locale without merging or editing rows', () => {
  const onQuantity = jest.fn();
  const fixture = [
    {...rows[0], barcode:'00I-01', stockCode:'I-01'},
    {...rows[1], barcode:'0I-01', stockCode:'SKU-02'},
  ];
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<CatalogPanel
    palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={authorizedSession} selectedStore={authorizedStore} lines={fixture}
    onAdd={jest.fn()} onBatchAdd={jest.fn()} onQuantity={onQuantity}
    onClear={jest.fn()} onReplace={jest.fn()}/>);});
  const search = (value:string) => act(() => {
    renderer.root.findByProps({testID:'basket-search-input'}).props.onChangeText(value);
  });
  const hasRow = (barcode:string) => renderer.root.findAllByProps({testID:'basket-line-' + barcode}).length > 0;
  try {
    search('i-01');
    expect(hasRow('00I-01')).toBe(true);
    expect(hasRow('0I-01')).toBe(true);
    search('00i-01');
    expect(hasRow('00I-01')).toBe(true);
    expect(hasRow('0I-01')).toBe(false);
    expect(onQuantity).not.toHaveBeenCalled();
    expect(fixture.map(row => row.quantity)).toEqual([2,8]);
  } finally {act(() => renderer.unmount());}
});

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
