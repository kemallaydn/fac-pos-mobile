import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const session: PosSessionSnapshot = {
  accessToken: 'jwt-test',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Test'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
};

test('terminal is loaded from verified backend and selected, never typed by UUID', async () => {
  const eligibleTerminals = jest.fn().mockResolvedValue({
    terminals: [{id: terminalId, code: 'POS-01'}],
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onClear = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={session}
        selectedStore={selectedStore}
        lines={[]}
        onAdd={jest.fn()}
        onQuantity={jest.fn()}
        onClear={onClear}
      />,
    );
  });
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function');
  expect(renderer.root.findAllByProps({testID: 'catalog-terminal-input'})).toHaveLength(0);
  expect(button('catalog-terminal-load')).toBeDefined();
  expect(button('catalog-search-button')?.props.disabled).toBe(true);
  await act(async () => {button('catalog-terminal-load')!.props.onPress();});
  expect(eligibleTerminals).toHaveBeenCalledWith({
    merchantId, storeId, accessToken: 'jwt-test',
  });
  expect(button('catalog-terminal-choice-' + terminalId)).toBeDefined();
  act(() => {button('catalog-terminal-choice-' + terminalId)!.props.onPress();});
  const barcode = renderer.root.findByProps({testID: 'catalog-barcode-input'});
  act(() => {barcode.props.onChangeText('8690000000012');});
  expect(button('catalog-search-button')?.props.disabled).toBe(false);
  expect(onClear).toHaveBeenCalled();
  act(() => renderer.unmount());
});

test('empty eligible terminal list keeps barcode request disabled', async () => {
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals: jest.fn().mockResolvedValue({terminals: []}),
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('dark')}
        baseUrl="https://pos.example.test"
        session={session}
        selectedStore={selectedStore}
        lines={[]}
        onAdd={jest.fn()}
        onQuantity={jest.fn()}
        onClear={jest.fn()}
      />,
    );
  });
  const load = renderer.root.findAllByProps({testID: 'catalog-terminal-load'})
    .find(node => typeof node.props.onPress === 'function');
  await act(async () => {load!.props.onPress();});
  expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'})).toHaveLength(0);
  const submit = renderer.root.findAllByProps({testID: 'catalog-search-button'})
    .find(node => typeof node.props.onPress === 'function');
  expect(submit?.props.disabled).toBe(true);
  act(() => renderer.unmount());
});
