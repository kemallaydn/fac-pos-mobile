import {
  currentCatalogFound, type ScopedCatalogFound,
} from '../src/features/catalog/catalogFoundScopeModel';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const merchantId = '11111111-1111-4111-8111-111111111111';
const storeId = '22222222-2222-4222-8222-222222222222';
const otherStoreId = '33333333-3333-4333-8333-333333333333';
const barcode = '0869000000001';
const terminalId = '44444444-4444-4444-8444-444444444444';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_SECRET_NOT_FOR_UI',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: '55555555-5555-4555-8555-555555555555', displayName: 'Test'},
  context: {userId: '55555555-5555-4555-8555-555555555555', merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'A', code: 'A'},
      {id: otherStoreId, name: 'B', code: 'B'}],
  }]},
};
const found: ScopedCatalogFound = {
  item: {barcode, stockCode: 'SKU-01', description: 'Birinci Mağaza Ürünü'},
  session, merchantId, storeId, baseUrl: 'https://pos.example.test',
  terminalId, barcode,
};
const trusted = {found, session, store: {merchantId, storeId},
  baseUrl: found.baseUrl, terminalId, barcode};

test('only exact original server-authorized scope can display or add FOUND identity', () => {
  expect(currentCatalogFound(trusted)).toEqual(found.item);
  expect(currentCatalogFound({...trusted, store: {merchantId, storeId: otherStoreId}}))
    .toBeNull();
  expect(currentCatalogFound({...trusted, session: {...session}})).toBeNull();
  expect(currentCatalogFound({...trusted, session: null})).toBeNull();
  expect(currentCatalogFound({...trusted, baseUrl: 'https://another.example.test'}))
    .toBeNull();
  expect(currentCatalogFound({...trusted, terminalId: 'another-terminal'}))
    .toBeNull();
  expect(currentCatalogFound({...trusted, barcode: '0869000000002'}))
    .toBeNull();
  expect(currentCatalogFound({...trusted, found: null})).toBeNull();
  expect(currentCatalogFound({...trusted, session: {
    ...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z',
  }})).toBeNull();
  expect(currentCatalogFound({...trusted, found: {
    ...found, item: {...found.item, barcode: 'wrong'},
  }})).toBeNull();
});
