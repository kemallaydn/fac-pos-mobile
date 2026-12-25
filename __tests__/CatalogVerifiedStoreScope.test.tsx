import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const userId = '63e8c628-3290-4fe2-a804-642ec2091685';
const merchantId = 'c82360b9-003b-45a7-8acf-e525d5e9d61b';
const storeId = '99fad8e6-bbf0-43c0-94fa-915672d582b0';
const session: PosSessionSnapshot = {
  accessToken: 'secret-jwt',
  accessTokenExpiresAt: '2099-01-01T00:00:00.000Z',
  user: {id: userId, displayName: 'Test'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Gerçek İşletme', role: 'CASHIER',
    stores: [{id: storeId, code: 'MERKEZ', name: 'Gerçek Mağaza'}],
  }]},
};
const forgedLabels: PosStoreSelection = {
  merchantId, storeId, merchantName: 'SAHTE İŞLETME',
  storeName: 'SAHTE MAĞAZA',
};
const oldRows = [
  {barcode: '0869000000001', stockCode: 'SECRET-SKU',
    description: 'ÖNCEKİ OTURUM ÜRÜNÜ', quantity: 2},
];

function render(
  currentSession: PosSessionSnapshot | null,
  store: PosStoreSelection | null,
) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const add = jest.fn();
  const onClear = jest.fn();
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={currentSession} selectedStore={store}
        lines={oldRows} onAdd={add} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()} onClear={onClear} onReplace={jest.fn()}
      />,
    );
  });
  return {renderer, add, onClear};
}

test('store IDs may be selected locally but names come only from verified server context', () => {
  const {renderer} = render(session, forgedLabels);
  expect(renderer.root.findByProps({testID: 'catalog-verified-store-label'})
    .props.children).toBe('Gerçek İşletme / Gerçek Mağaza');
  expect(renderer.root.findAllByProps({testID: 'catalog-locked'})).toHaveLength(0);
  expect(renderer.root.findByProps({testID: 'catalog-basket-count'})
    .props.children).toEqual(['Ürün listesi · ', 2, ' adet']);
  expect(renderer.root.findAllByProps({testID: 'basket-line-0869000000001'}))
    .not.toHaveLength(0);
  act(() => renderer.unmount());
});

test.each([
  ['foreign store', session, {...forgedLabels, storeId: 'foreign-store-id'}],
  ['foreign merchant', session, {...forgedLabels, merchantId: 'foreign-merchant-id'}],
  ['expired session', {...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z'}, forgedLabels],
  ['signed out', null, forgedLabels],
] as const)('%s never displays stale basket or enables catalog calls',
  (_name, currentSession, store) => {
    jest.mocked(createPosApiClient).mockClear();
    const {renderer, add, onClear} = render(
      currentSession as PosSessionSnapshot | null,
      store as PosStoreSelection,
    );
    expect(renderer.root.findByProps({testID: 'catalog-locked'})).toBeDefined();
    expect(renderer.root.findAllByProps({testID: 'catalog-verified-store-label'}))
      .toHaveLength(0);
    expect(renderer.root.findByProps({testID: 'catalog-basket-count'})
      .props.children).toEqual(['Ürün listesi · ', 0, ' adet']);
    expect(renderer.root.findAllByProps({testID: 'basket-line-0869000000001'}))
      .toHaveLength(0);
    expect(renderer.root.findAllByProps({testID: 'basket-clear'}))
      .toHaveLength(0);
    expect(renderer.root.findAllByProps({testID: 'catalog-terminal-load'}))
      .toHaveLength(0);
    expect(add).not.toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
    expect(createPosApiClient).not.toHaveBeenCalled();
    act(() => renderer.unmount());
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
