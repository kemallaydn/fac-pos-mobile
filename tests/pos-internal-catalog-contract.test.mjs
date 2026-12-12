import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

// SAMPLE identity-only contract verified against backend B1.21 OpenAPI at
// fac-pos-backend main ad5b3ab191b6454c8f55bb7c972faa0af84437e7.
// No live backend or terminal attestation happens inside this test.
const scope = Object.freeze({
  accessToken: 'memory-only-access',
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  terminalId: '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
  barcode: '0000000123',
});
const item = Object.freeze({
  barcode: '0000000123',
  stockCode: 'SKU-123',
  description: 'Taze Elma',
});
const found = Object.freeze({status: 'FOUND', item});
const missing = Object.freeze({status: 'NOT_FOUND', item: null});
const response = (value, status = 200) => ({
  ok: status >= 200 && status < 300, status,
  json: async () => value,
});
const client = transport => createPosApiClient({
  baseUrl: 'https://pos.example.test', timeoutMs: 1000, transport,
});
const rejects = kind => error => error instanceof PosApiFailure && error.kind === kind;

test('INTERNAL exact identity read uses only no-store GET with fresh bearer and four selectors', async () => {
  const requests = [];
  const api = client(async (url, opts) => {
    requests.push({url, opts});
    return response(found);
  });
  const result = await api.lookupInternalCatalog(scope);
  assert.deepEqual(result, found);
  assert.equal(requests.length, 1);
  const {url, opts} = requests[0];
  const uri = new URL(url);
  assert.equal(uri.pathname, '/api/v1/internal-catalog/items/lookup');
  assert.equal(uri.searchParams.size, 4);
  assert.deepEqual(Object.fromEntries(uri.searchParams), {
    merchantId: scope.merchantId,
    storeId: scope.storeId,
    terminalId: scope.terminalId,
    barcode: scope.barcode,
  });
  assert.equal(opts.method, 'GET');
  assert.equal(opts.redirect, 'error');
  assert.equal(opts.headers.Authorization, 'Bearer memory-only-access');
  assert.equal(opts.headers['Cache-Control'], 'no-store');
  assert.equal('body' in opts, false);
  assert.equal(result.item.barcode, '0000000123');
  assert.deepEqual(Object.keys(result), ['status', 'item']);
  assert.deepEqual(Object.keys(result.item), ['barcode', 'stockCode', 'description']);
  assert.doesNotMatch(uri.pathname, /price|stock|sale|payment|pms|erp/i);
});

test('backend NOT_FOUND remains explicit and never synthesizes unpriced or free identity', async () => {
  let reads = 0;
  const result = await client(async () => {
    reads++;
    return response(missing);
  }).lookupInternalCatalog(scope);
  assert.deepEqual(result, missing);
  assert.equal(reads, 1);
});

test('untrusted selectors, tokens and barcodes cannot reach INTERNAL transport', async () => {
  let reads = 0;
  const api = client(async () => {
    reads++;
    return response(found);
  });
  const bad = [
    {...scope, merchantId: 'invalid'},
    {...scope, storeId: 'invalid'},
    {...scope, terminalId: 'invalid'},
    {...scope, barcode: ''},
    {...scope, barcode: ' 0000000123'},
    {...scope, barcode: '0000000123 '},
    {...scope, barcode: '0000000123/../../'},
    {...scope, barcode: '123\n456'},
    {...scope, barcode: 'X'.repeat(65)},
    {...scope, accessToken: 'Bearer\nInjected: yes'},
  ];
  for (const entry of bad) {
    await assert.rejects(api.lookupInternalCatalog(entry), rejects('CONFIGURATION'));
  }
  assert.equal(reads, 0);
});

test('UNKNOWN, forged financial authority and foreign barcode responses fail closed', async () => {
  const corrupt = [
    null, {},
    {status: 'UNKNOWN', item: null},
    {status: 'APPROVED', item},
    {status: 'NOT_FOUND', item},
    {status: 'FOUND', item: null},
    {status: 'FOUND', item: {...item, barcode: '0000000124'}},
    {status: 'FOUND', item: {...item, stockCode: 'BAD SKU'}},
    {status: 'FOUND', item: {...item, description: ' Taze Elma'}},
    {status: 'FOUND', item: {...item, description: 'X'.repeat(201)}},
    {status: 'FOUND', item: {...item, description: 'X\nY'}},
    {status: 'FOUND', item: {...item, description: 'El\ud800ma'}},
    {status: 'FOUND', item: {...item, description: 'El\u009fma'}},
    {status: 'FOUND', item: {...item, priceMinor: '0'}},
    {status: 'FOUND', item: {...item, sellableStock: 12}},
    {status: 'FOUND', item: {...item, taxRate: 20}},
    {status: 'FOUND', item, category: 'APPROVED'},
    {status: 'FOUND', item, paymentReady: true},
    {...missing, fiscalStatus: 'SUCCESS'},
  ];
  for (const value of corrupt) {
    let reads = 0;
    await assert.rejects(client(async () => {
      reads++;
      return response(value);
    }).lookupInternalCatalog(scope), rejects('INVALID_RESPONSE'));
    assert.equal(reads, 1);
  }
});

test('authorization/feature off/server failures do not retry or fall back to legacy PMS', async () => {
  for (const [status, kind] of [
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'HTTP_ERROR'],
    [503, 'HTTP_ERROR'],
    [201, 'HTTP_ERROR'],
  ]) {
    let calls = 0;
    const api = client(async () => {
      calls++;
      return response(missing, status);
    });
    await assert.rejects(api.lookupInternalCatalog(scope), rejects(kind));
    assert.equal(calls, 1);
  }
});

test('network loss returns NETWORK_UNAVAILABLE without a second GET or hidden fallback', async () => {
  let calls = 0;
  const api = client(async () => {
    calls++;
    throw new Error('test-only offline transport');
  });
  await assert.rejects(api.lookupInternalCatalog(scope), rejects('NETWORK_UNAVAILABLE'));
  assert.equal(calls, 1);
});
