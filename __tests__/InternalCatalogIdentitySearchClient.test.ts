import {
  createPosApiClient, PosApiFailure, type HttpTransport,
  type InternalCatalogIdentitySearchQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const terminalId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const id = '1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input: InternalCatalogIdentitySearchQuery = {
  accessToken: 'ACTIVE_MEMORY_ONLY', merchantId, storeId,
  terminalId, query: 'Elma', page: 0, limit: 2,
};
const row = {id, sku: 'SKU-ELMA', description: 'Elma',
  barcodes: ['0000123', '00000001']};
const found = {merchantId, storeId, page: 0, limit: 2,
  hasNext: false, products: [row]};

function fake(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300, json: async () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  return {transport, client};
}

test('terminal-scoped opt-in search sends exact no-store GET; no price, stock, PMS or sale', async () => {
  const {client, transport} = fake(found);
  await expect(client.searchInternalCatalog(input)).resolves.toEqual(found);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  const uri = new URL(url);
  expect(uri.pathname).toBe('/api/v1/internal-catalog/items/search');
  expect(Object.fromEntries(uri.searchParams)).toEqual({
    merchantId, storeId, terminalId, query: 'Elma', page: '0', limit: '2',
  });
  expect(options.method).toBe('GET');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer ACTIVE_MEMORY_ONLY');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(options.body).toBeUndefined();
  expect(url).not.toMatch(/pms|erp|provider|price|stock|tax|sale|payment/i);
  expect(found.products[0].barcodes).toContain('00000001');
});

test('default paging and verified empty result are not a price, UNKNOWN or error', async () => {
  const empty = {merchantId, storeId, page: 0, limit: 20,
    hasNext: false, products: []};
  const {client, transport} = fake(empty);
  await expect(client.searchInternalCatalog({
    accessToken: input.accessToken, merchantId, storeId, terminalId, query: 'Gıda',
  })).resolves.toEqual(empty);
  const uri = new URL(jest.mocked(transport).mock.calls[0][0]);
  expect(Object.fromEntries(uri.searchParams)).toEqual({
    merchantId, storeId, terminalId, query: 'Gıda', page: '0', limit: '20',
  });
});

test.each([
  {...input, merchantId: 'wrong'},
  {...input, storeId: 'wrong'},
  {...input, terminalId: 'wrong'},
  {...input, query: ''},
  {...input, query: 'a'},
  {...input, query: ' Elma'},
  {...input, query: 'Elma '},
  {...input, query: 'El\nma'},
  {...input, query: 'El\u0080ma'},
  {...input, query: 'El\u009fma'},
  {...input, query: 'El\ud800ma'},
  {...input, query: 'El\udc00ma'},
  {...input, query: 'X'.repeat(65)},
  {...input, page: -1},
  {...input, page: 1001},
  {...input, page: NaN},
  {...input, limit: 0},
  {...input, limit: 21},
  {...input, limit: 1.2},
  {...input, accessToken: 'Bearer\nInjected: true'},
])('invalid scope, query or paging is rejected before any network call: %#', async bad => {
  const {client, transport} = fake(found);
  await expect(client.searchInternalCatalog(bad))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {name: 'other merchant', value: {...found, merchantId: storeId}},
  {name: 'other store', value: {...found, storeId: merchantId}},
  {name: 'wrong page', value: {...found, page: 1}},
  {name: 'wrong limit', value: {...found, limit: 4}},
  {name: 'false continuation', value: {...found, hasNext: true}},
  {name: 'extra price', value: {...found, priceMinor: '0'}},
  {name: 'extra stock', value: {...found, stockCount: 15}},
  {name: 'extra payment', value: {...found, paymentAuthorized: true}},
  {name: 'line price', value: {...found, products: [{...row, price: 1}]}},
  {name: 'line tax', value: {...found, products: [{...row, vatRate: 20}]}},
  {name: 'line category', value: {...found, products: [{...row, approvedCategory: 'FOOD'}]}},
  {name: 'foreign row id', value: {...found, products: [{...row, id: 'wrong'}]}},
  {name: 'invalid sku', value: {...found, products: [{...row, sku: 'bad SKU'}]}},
  {name: 'empty barcodes', value: {...found, products: [{...row, barcodes: []}]}},
  {name: 'duplicate barcode', value: {...found, products: [{...row, barcodes: ['0000123', '0000123']}]}},
  {name: 'barcode numeric conversion', value: {...found, products: [{...row, barcodes: [123]}]}},
  {name: 'blank description', value: {...found, products: [{...row, description: ' '}]}},
  {name: 'isolated surrogate', value: {...found, products: [{...row, description: 'El\ud800ma'}]}},
  {name: 'C1 control', value: {...found, products: [{...row, description: 'El\u009fma'}]}},
  {name: 'response null', value: null},
])('untrusted $name response cannot become sellable identity', async ({value}) => {
  const {client} = fake(value);
  await expect(client.searchInternalCatalog(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [500, 'HTTP_ERROR'], [201, 'HTTP_ERROR'],
] as const)('HTTP %d fails closed without retries: %s', async (status, kind) => {
  const {client, transport} = fake(found, status);
  await expect(client.searchInternalCatalog(input)).rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('offline never tries PMS or a second request', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  const error = await client.searchInternalCatalog(input).catch(e => e) as PosApiFailure;
  expect(error.kind).toBe('NETWORK_UNAVAILABLE');
  expect(transport).toHaveBeenCalledTimes(1);
});

const alternateSkuRow = {...row, id: '2005f337-2e39-4d03-813c-775b18af3608', barcodes: ['987']};

test('distinct product IDs cannot share an exact SKU', async () => {
  const {client} = fake({...found, products: [row, alternateSkuRow]});
  await expect(client.searchInternalCatalog(input)).rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([['SKU-A', 'sku-a'], ['001', '1']])('distinct exact SKUs %s and %s remain valid', async (firstSku, secondSku) => {
  const result = {...found, products: [{...row, sku: firstSku}, {...alternateSkuRow, sku: secondSku}]};
  await expect(fake(result).client.searchInternalCatalog(input)).resolves.toEqual(result);
});
