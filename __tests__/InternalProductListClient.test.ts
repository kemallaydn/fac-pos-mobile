import {
  createPosApiClient, PosApiFailure, type HttpTransport,
  type InternalProductListQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const p1 = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const p2 = '1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input: InternalProductListQuery = {
  accessToken: 'ACTIVE_MEMORY_ONLY', merchantId, storeId, page: 0, limit: 2,
};
const one = {id: p1, sku: 'SKU-2', description: 'Elma',
  barcodes: ['000000001', '000123']};
const two = {id: p2, sku: 'SKU-1', description: 'Armut', barcodes: ['007']};
const ok = {merchantId, storeId, page: 0, limit: 2, hasNext: true, products: [one, two]};

function server(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  return {transport, client};
}

test('exact 200 scoped GET preserves all leading-zero aliases and never asks for price', async () => {
  const {client, transport} = server(ok);
  await expect(client.listInternalProducts(input)).resolves.toEqual(ok);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  const endpoint = new URL(url);
  expect(endpoint.pathname).toBe('/api/v1/internal-catalog/products');
  expect(Object.fromEntries(endpoint.searchParams)).toEqual({
    merchantId, storeId, page: '0', limit: '2',
  });
  expect(options.method).toBe('GET');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer ACTIVE_MEMORY_ONLY');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(options.body).toBeUndefined();
  expect(url).not.toMatch(/provider|pms|price|stock|tax/i);
});


test('manager search encodes exact barcode and never creates price or stock authority', async () => {
  const {client, transport} = server(ok);
  await expect(client.listInternalProducts({...input, query: '00000123'}))
    .resolves.toEqual(ok);
  const [url] = jest.mocked(transport).mock.calls[0];
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId, storeId, page: '0', limit: '2', query: '00000123',
  });
  expect(url).not.toMatch(/provider|pms|price|stock|tax/i);
});

test.each([' leading', 'trailing ', 'x'.repeat(65), 'line\nfeed',
  'a\u0080b', 'a\u009fb', 'x\ud800', '\udc00x', 'x'.repeat(63) + '🍎'])(
  'invalid admin search %p is never transmitted', async query => {
    const {client, transport} = server(ok);
    await expect(client.listInternalProducts({...input, query}))
      .rejects.toMatchObject({kind: 'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  },
);

test.each(['', 'İ', 'Gıda 🍎 & +', 'ş'.repeat(62) + '🍎'])(
  'optional manager filter %p preserves its exact value', async query => {
    const {client, transport} = server(ok);
    await expect(client.listInternalProducts({...input, query})).resolves.toEqual(ok);
    const [url] = jest.mocked(transport).mock.calls[0];
    expect(new URL(url).searchParams.getAll('query')).toEqual(query ? [query] : []);
  },
);

test('default page 0, limit 20 and verified empty list are distinct from errors', async () => {
  const page = {merchantId, storeId, page: 0, limit: 20,
    hasNext: false, products: []};
  const {client, transport} = server(page);
  await expect(client.listInternalProducts({
    accessToken: input.accessToken, merchantId, storeId,
  })).resolves.toEqual(page);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input, merchantId: 'WRONG'},
  {...input, storeId: 'WRONG'},
  {...input, page: -1},
  {...input, page: 1001},
  {...input, page: 0.5},
  {...input, limit: 0},
  {...input, limit: 51},
  {...input, limit: NaN},
  {...input, accessToken: 'Bearer\nInjected: yes'},
])('untrusted list input fails before transmission: %#', async bad => {
  const {client, transport} = server(ok);
  await expect(client.listInternalProducts(bad)).rejects.toMatchObject({
    kind: 'CONFIGURATION',
  });
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {name: 'other merchant', value: {...ok, merchantId: storeId}},
  {name: 'other store', value: {...ok, storeId: merchantId}},
  {name: 'wrong page', value: {...ok, page: 1}},
  {name: 'wrong page size', value: {...ok, limit: 1}},
  {name: 'unknown currency', value: {...ok, currency: 'TRY'}},
  {name: 'unknown price', value: {...ok, products: [{...one, priceMinor: '100'}, two]}},
  {name: 'unknown inventory', value: {...ok, products: [{...one, stock: 5}, two]}},
  {name: 'barcode converted to number', value: {...ok, products: [{...one, barcodes: [123]}, two]}},
  {name: 'duplicate same barcode', value: {...ok, products: [{...one, barcodes: ['000123', '000123']}, two]}},
  {name: 'cross-product duplicate barcode', value: {...ok, products: [one, {...two, barcodes: ['000123']}]}},
  {name: 'duplicate product id', value: {...ok, products: [one, {...two, id: p1}]}},
  {name: 'invalid product uuid', value: {...ok, products: [{...one, id: 'bad'}, two]}},
  {name: 'bad SKU', value: {...ok, products: [{...one, sku: 'bad SKU'}, two]}},
  {name: 'empty barcode array', value: {...ok, products: [{...one, barcodes: []}, two]}},
  {name: 'blank description', value: {...ok, products: [{...one, description: ' '}, two]}},
  {name: 'isolated surrogate', value: {...ok, products: [{...one, description: 'El\ud800ma'}, two]}},
  {name: 'C1 control', value: {...ok, products: [{...one, description: 'El\u0080ma'}, two]}},
  {name: 'partial page claiming another page', value: {...ok, products: [one]}},
  {name: 'more than limit', value: {...ok, products: [one, two, {...one, id: '2005f337-2e39-4d03-813c-775b18af3608'}]}},
  {name: 'undefined page', value: {merchantId, storeId, hasNext: false, products: []}},
  {name: 'error envelope', value: {error:'SERVER_DOWN'}},
  {name: 'null page', value: null},
])('malformed $name list response never becomes current product identity', async ({value}) => {
  const {client} = server(value);
  await expect(client.listInternalProducts(input)).rejects.toMatchObject({
    kind: 'INVALID_RESPONSE',
  });
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [500, 'HTTP_ERROR'], [201, 'HTTP_ERROR'],
] as const)('HTTP %d never leaks a product list', async (status, kind) => {
  const {client, transport} = server(ok, status);
  await expect(client.listInternalProducts(input)).rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network loss never triggers a second request or silent internal fallback', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  const error = await client.listInternalProducts(input).catch(e => e) as PosApiFailure;
  expect(error.kind).toBe('NETWORK_UNAVAILABLE');
  expect(transport).toHaveBeenCalledTimes(1);
});

const alternateSkuRow = {...one, id: '2005f337-2e39-4d03-813c-775b18af3608', barcodes: ['987']};

test('distinct product IDs cannot share an exact SKU', async () => {
  const {client} = server({...ok, products: [one, alternateSkuRow]});
  await expect(client.listInternalProducts(input)).rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([['SKU-A', 'sku-a'], ['001', '1']])('distinct exact SKUs %s and %s remain valid', async (firstSku, secondSku) => {
  const result = {...ok, products: [{...one, sku: firstSku}, {...alternateSkuRow, sku: secondSku}]};
  await expect(server(result).client.listInternalProducts(input)).resolves.toEqual(result);
});
