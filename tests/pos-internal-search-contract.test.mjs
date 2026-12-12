import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

// SAMPLE transport, against the PROPOSED backend #247 OpenAPI. Not live HTTP.
const scope = {
  accessToken: 'test-bearer-in-memory',
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  terminalId: '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
  query: 'Elma', page: 0, limit: 2,
};
const row = {
  id: '3e65f05f-9c82-4c9a-8682-24652be518f1',
  sku: 'SKU-ELMA', description: 'Elma', barcodes: ['000123'],
};
const found = {merchantId: scope.merchantId, storeId: scope.storeId,
  page: 0, limit: 2, hasNext: false, products: [row]};
const respond = (value, status = 200) => ({status, ok: status >= 200 && status < 300,
  json: async () => value});
const make = transport => createPosApiClient({
  baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
});
const wrong = kind => e => e instanceof PosApiFailure && e.kind === kind;

test('INTERNAL terminal search uses GET, bearer, no-store and exactly six selectors', async () => {
  const calls = [];
  const api = make(async (url, opts) => {
    calls.push({url, opts});
    return respond(found);
  });
  assert.deepEqual(await api.searchInternalCatalog(scope), found);
  assert.equal(calls.length, 1);
  const {url, opts} = calls[0], uri = new URL(url);
  assert.equal(uri.pathname, '/api/v1/internal-catalog/items/search');
  assert.equal(uri.searchParams.size, 6);
  assert.deepEqual(Object.fromEntries(uri.searchParams), {
    merchantId: scope.merchantId, storeId: scope.storeId,
    terminalId: scope.terminalId, query: 'Elma', page: '0', limit: '2',
  });
  assert.equal(opts.method, 'GET');
  assert.equal(opts.headers.Authorization, 'Bearer test-bearer-in-memory');
  assert.equal(opts.headers['Cache-Control'], 'no-store');
  assert.equal('body' in opts, false);
});

test('empty page remains empty, not zero-price or UNKNOWN; leading-zero barcode stays string', async () => {
  const first = await make(async () => respond(found)).searchInternalCatalog(scope);
  assert.equal(first.products[0].barcodes[0], '000123');
  const empty = {...found, products: []};
  assert.deepEqual(await make(async () => respond(empty)).searchInternalCatalog(scope), empty);
});

test('invalid source scope/query/paging refuses request before transport', async () => {
  let calls = 0;
  const api = make(async () => {calls++; return respond(found);});
  for (const bad of [
    {...scope, storeId: 'wrong'}, {...scope, terminalId: 'wrong'},
    {...scope, query: ''}, {...scope, query: 'a'},
    {...scope, query: ' Elma'}, {...scope, query: 'Elma\n'},
    {...scope, query: 'El\u0080ma'}, {...scope, query: 'El\u009fma'},
    {...scope, query: 'El\ud800ma'}, {...scope, query: 'El\udc00ma'},
    {...scope, page: -1}, {...scope, limit: 21},
    {...scope, accessToken: 'evil\nHeader'},
  ]) await assert.rejects(api.searchInternalCatalog(bad), wrong('CONFIGURATION'));
  assert.equal(calls, 0);
});

test('valid supplementary Unicode survives search URL encoding unchanged', async () => {
  const query = 'G\u0131da \ud83c\udf4e';
  const api = make(async url => {
    assert.equal(new URL(url).searchParams.get('query'), query);
    return respond(found);
  });
  assert.deepEqual(await api.searchInternalCatalog({...scope, query}), found);
});

const manager = {
  accessToken: scope.accessToken, merchantId: scope.merchantId,
  storeId: scope.storeId, page: 0, limit: 2,
};

test('invalid optional manager filter never reaches HTTP or becomes a URIError', async () => {
  let calls = 0;
  const api = make(async () => {calls++; return respond(found);});
  for (const query of [null, 0, ' Elma', 'Elma ', 'a\nb', 'a\u007fb',
    'a\u0080b', 'a\u009fb', 'a\ud800', '\udc00b', 'a'.repeat(63) + '🍎']) {
    await assert.rejects(api.listInternalProducts({...manager, query}), wrong('CONFIGURATION'));
  }
  assert.equal(calls, 0);
});

test('manager filter remains optional and permits one character and 64 UTF-16 units', async () => {
  const requests = [];
  const api = make(async url => {requests.push(new URL(url)); return respond(found);});
  const queries = [undefined, '', 'İ', 'Gıda 🍎 & +', 'ş'.repeat(62) + '🍎'];
  for (const query of queries) {
    assert.deepEqual(await api.listInternalProducts({...manager, query}), found);
  }
  assert.deepEqual(requests.map(url => url.searchParams.getAll('query')),
    queries.map(query => query ? [query] : []));
});

test('foreign rows, price/stock/authorized fields and invalid pagination fail closed', async () => {
  for (const value of [
    {...found, merchantId: scope.storeId},
    {...found, storeId: scope.merchantId},
    {...found, page: 1},
    {...found, hasNext: true},
    {...found, price: 0},
    {...found, paymentReady: true},
    {...found, products: [{...row, availableStock: 20}]},
    {...found, products: [{...row, priceMinor: '100'}]},
    {...found, products: [{...row, description: '  Elma'}]},
    {...found, products: [{...row, barcodes: [123]}]},
    null,
  ]) await assert.rejects(make(async () => respond(value)).searchInternalCatalog(scope),
    wrong('INVALID_RESPONSE'));
});

test('disabled route, denied session, network loss never fallback to PMS or retry', async () => {
  for (const [status, kind] of [[401,'UNAUTHORIZED'], [403,'FORBIDDEN'],
    [404,'HTTP_ERROR'], [503,'HTTP_ERROR']]) {
    let calls = 0;
    const api = make(async () => {calls++; return respond(found, status);});
    await assert.rejects(api.searchInternalCatalog(scope), wrong(kind));
    assert.equal(calls, 1);
  }
  let calls = 0;
  await assert.rejects(make(async () => {calls++; throw new Error('offline');})
    .searchInternalCatalog(scope), wrong('NETWORK_UNAVAILABLE'));
  assert.equal(calls, 1);
});
