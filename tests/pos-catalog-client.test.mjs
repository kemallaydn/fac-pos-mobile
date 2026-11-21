import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const ids = {
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  terminalId: '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
  barcode: '8690000000012',
  accessToken: 'opaque-test-token',
};
const item = {barcode: ids.barcode, stockCode: 'STOCK-12', description: 'Ürün açıklaması'};
const ok = data => ({ok: true, status: 200, json: async () => data});
const api = transport => createPosApiClient({baseUrl: 'https://pos.example.test', transport});
const invalid = kind => e => e instanceof PosApiFailure && e.kind === kind;

test('scoped catalog lookup sends only GET with bearer and validated encoded selectors', async () => {
  let actual;
  const client = api(async (url, opts) => {
    actual = {url, opts};
    return ok({status: 'FOUND', item});
  });
  const result = await client.lookupCatalog(ids);
  assert.deepEqual(result, {status: 'FOUND', item});
  assert.equal(actual.opts.method, 'GET');
  assert.equal(actual.opts.redirect, 'error');
  assert.equal(actual.opts.headers.Authorization, 'Bearer opaque-test-token');
  assert.equal('body' in actual.opts, false);
  const url = new URL(actual.url);
  assert.equal(url.pathname, '/api/v1/catalog/items/lookup');
  for (const name of ['merchantId','storeId','terminalId','barcode']) {
    assert.equal(url.searchParams.get(name), ids[name]);
  }
  assert.equal(url.searchParams.size, 4);
});

test('NOT_FOUND and UNKNOWN never contain products, prices or optimistic checkout state', async () => {
  for (const status of ['NOT_FOUND', 'UNKNOWN']) {
    const result = await api(async () => ok({status, item: null})).lookupCatalog(ids);
    assert.deepEqual(result, {status, item: null});
    assert.deepEqual(Object.keys(result), ['status', 'item']);
  }
});

test('malformed item responses are rejected without leaking financial data', async () => {
  const responses = [
    null,
    {},
    {status: 'SUCCESS', item},
    {status: 'UNKNOWN', item},
    {status: 'NOT_FOUND', item},
    {status: 'FOUND', item: null},
    {status: 'FOUND', item: {...item, price: 0}},
    {status: 'FOUND', item: {...item, barcode: ''}},
    {status: 'FOUND', item: {...item, description: ''}},
    {status: 'FOUND', item: {...item, stockCode: null}},
    {status: 'FOUND', item, provider: 'forged'},
  ];
  for (const data of responses) {
    await assert.rejects(api(async () => ok(data)).lookupCatalog(ids),
      invalid('INVALID_RESPONSE'));
  }
});

test('invalid UUID, barcode or bearer never reaches transport', async () => {
  let calls = 0;
  const client = api(async () => {calls++; return ok({status: 'UNKNOWN', item: null});});
  for (const options of [
    {...ids, terminalId: 'invalid'},
    {...ids, storeId: 'another-store'},
    {...ids, merchantId: '\\n'},
    {...ids, barcode: '/etc/passwd'},
    {...ids, barcode: ' '},
    {...ids, accessToken: 'injected\nheader'},
  ]) {
    await assert.rejects(client.lookupCatalog(options), invalid('CONFIGURATION'));
  }
  assert.equal(calls, 0);
});

test('authorization and unavailable PMS transport never return a fabricated product', async () => {
  for (const status of [401, 403, 503]) {
    const client = api(async () => ({ok: false, status, json: async () => null}));
    await assert.rejects(client.lookupCatalog(ids),
      invalid(status === 401 ? 'UNAUTHORIZED' :
        status === 403 ? 'FORBIDDEN' : 'HTTP_ERROR'));
  }
});
