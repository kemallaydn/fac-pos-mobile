import {
  createPosApiClient, type CatalogLookupQuery,
  type HttpTransport, PosApiFailure,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const terminalId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const input: CatalogLookupQuery = {
  accessToken: 'IN_MEMORY_ACCESS', merchantId, storeId, terminalId, barcode: '0000123',
};
const found = {
  status: 'FOUND', item: {barcode: '0000123', stockCode: 'SKU-1', description: 'Elma'},
};
const notFound = {status: 'NOT_FOUND', item: null};

function server(value: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => value,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  return {transport, client};
}

test('opt-in INTERNAL GET preserves exact barcode and never sends money or provider data', async () => {
  const {client, transport} = server(found);
  await expect(client.lookupInternalCatalog(input)).resolves.toEqual(found);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-catalog/items/lookup');
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId, storeId, terminalId, barcode: '0000123',
  });
  expect(url).not.toMatch(/pms|provider|price|stock|payment|tax|erp/i);
  expect(options.method).toBe('GET');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer IN_MEMORY_ACCESS');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(options.body).toBeUndefined();
});

test('verified NOT_FOUND is separate from errors and never fabricates a free item', async () => {
  const {client, transport} = server(notFound);
  await expect(client.lookupInternalCatalog(input)).resolves.toEqual(notFound);
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([
  {...input, merchantId: 'FOREIGN'},
  {...input, storeId: 'FOREIGN'},
  {...input, terminalId: 'FOREIGN'},
  {...input, barcode: ''},
  {...input, barcode: ' 0000123'},
  {...input, barcode: '0000123\n'},
  {...input, barcode: '0000123/'},
  {...input, barcode: 'X'.repeat(65)},
  {...input, accessToken: 'Header\nInjected: true'},
])('malformed scope/barcode/token cannot issue any INTERNAL request: %#', async bad => {
  const {client, transport} = server(found);
  await expect(client.lookupInternalCatalog(bad))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {name: 'UNKNOWN from wrong adapter', value: {status: 'UNKNOWN', item: null}},
  {name: 'untrusted APPROVED', value: {status: 'APPROVED', item: found.item}},
  {name: 'cross-barcode replay', value: {status: 'FOUND', item: {...found.item, barcode: '0000124'}}},
  {name: 'missing FOUND item', value: {status: 'FOUND', item: null}},
  {name: 'NOT_FOUND with item', value: {status: 'NOT_FOUND', item: found.item}},
  {name: 'foreign stock code', value: {status: 'FOUND', item: {...found.item, stockCode: 'SKU BAD'}}},
  {name: 'oversized SKU', value: {status: 'FOUND', item: {...found.item, stockCode: 'S'.repeat(65)}}},
  {name: 'trimmed description', value: {status: 'FOUND', item: {...found.item, description: ' Elma'}}},
  {name: 'newline description', value: {status: 'FOUND', item: {...found.item, description: 'El\nma'}}},
  {name: 'oversized description', value: {status: 'FOUND', item: {...found.item, description: 'E'.repeat(201)}}},
  {name: 'isolated surrogate', value: {...found, item: {...found.item, description: 'El\ud800ma'}}},
  {name: 'C1 control', value: {...found, item: {...found.item, description: 'El\u0080ma'}}},
  {name: 'price injected', value: {...found, item: {...found.item, priceMinor: '1'}}},
  {name: 'live stock injected', value: {...found, item: {...found.item, availableStock: 7}}},
  {name: 'tax injected', value: {...found, taxPercent: 20}},
  {name: 'approved unit injected', value: {...found, certifiedUnit: 'KG'}},
  {name: 'unknown response field', value: {...notFound, reason: 'FREE'}},
  {name: 'null body', value: null},
])('refuses $name from server without implicit PMS fallback', async ({value}) => {
  const {client, transport} = server(value);
  await expect(client.lookupInternalCatalog(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [500, 'HTTP_ERROR'], [201, 'HTTP_ERROR'],
] as const)('HTTP %d refuses INTERNAL lookup with %s', async (status, kind) => {
  const {client, transport} = server(found, status);
  await expect(client.lookupInternalCatalog(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network failure never causes a fallback read or automatic retry', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  const result = await client.lookupInternalCatalog(input).catch(e => e) as PosApiFailure;
  expect(result.kind).toBe('NETWORK_UNAVAILABLE');
  expect(transport).toHaveBeenCalledTimes(1);
});
