import {
  createPosApiClient, PosApiFailure, type HttpTransport, type InternalProductRegistration,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = 'a482f922-8e67-4f86-83d7-fb4c9ac45d44';
const storeId = 'f82c71c3-79ab-459c-9c70-2348b25c8040';
const productId = 'd8f526c0-1b22-4e80-aab4-0f770d9c58cf';
const input: InternalProductRegistration = {
  accessToken: 'MEMORY_ONLY_TOKEN', merchantId, storeId,
  sku: 'SKU-01', description: 'Elma', barcode: '0001234567890',
};
const response = {id: productId, merchantId,
  sku: 'SKU-01', description: 'Elma', barcode: '0001234567890'};
const server = (body: unknown, status = 201) => {
  const transport: HttpTransport = jest.fn(async () => ({
    ok: status >= 200 && status < 300,
    status, json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
};

test('one exact authorized POST, 201 only, no-store and no price/stock/provider', async () => {
  const {transport, client} = server(response);
  await expect(client.registerInternalProduct(input)).resolves.toEqual(response);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(url).toBe('https://pos.example.test/api/v1/internal-catalog/products');
  expect(options.method).toBe('POST');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_ONLY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(options.body!)).toEqual({
    merchantId, storeId, sku: 'SKU-01', description: 'Elma', barcode: '0001234567890',
  });
  expect(options.body).not.toMatch(/(?:price|stock|unit|tax|actor|provider)/i);
});

test.each([
  {...input, barcode: '000 123'},
  {...input, sku: 'BAD SKU'},
  {...input, description: ' Elma'},
  {...input, description: 'Elma\nX'},
  {...input, description: ''},
  {...input, description: 'El\ud800ma'},
  {...input, description: 'El\udc00ma'},
  {...input, description: 'El\u0080ma'},
  {...input, storeId: 'NOT_UUID'},
  {...input, merchantId: 'NOT_UUID'},
])('invalid identity request is rejected without network I/O: %#', async bad => {
  const {transport, client} = server(response);
  await expect(client.registerInternalProduct(bad)).rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {name: 'foreign merchant', value: {...response, merchantId: storeId}},
  {name: 'different barcode', value: {...response, barcode: '1234567890'}},
  {name: 'different SKU', value: {...response, sku: 'SKU-02'}},
  {name: 'different description', value: {...response, description: 'Wrong'}},
  {name: 'unknown price', value: {...response, price: 0}},
  {name: 'unknown stock', value: {...response, stock: 100}},
  {name: 'untrusted id', value: {...response, id: 'NOT_UUID'}},
  {name: 'missing id', value: {merchantId, sku: input.sku, description: input.description, barcode: input.barcode}},
])('invalid server product $name is rejected (never sellable)', async ({value}) => {
  const {client} = server(value);
  await expect(client.registerInternalProduct(input)).rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [200, 'HTTP_ERROR'],
  [204, 'HTTP_ERROR'],
  [401, 'UNAUTHORIZED'],
  [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'],
] as const)('status %d is not a product success', async (status, kind) => {
  const {transport, client} = server({}, status);
  const error = await client.registerInternalProduct(input).catch(e => e) as PosApiFailure;
  expect(error).toBeInstanceOf(PosApiFailure);
  expect(error.kind).toBe(kind);
  expect(transport).toHaveBeenCalledTimes(1);
});

test('offline failure never retries administrative write', async () => {
  const transport: HttpTransport = jest.fn(async () => {
    throw new Error('offline');
  });
  const client = createPosApiClient({baseUrl: 'https://pos.example.test', transport});
  await expect(client.registerInternalProduct(input)).rejects.toMatchObject({
    kind: 'NETWORK_UNAVAILABLE',
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

test('registration preserves exact Turkish and supplementary label at the bound', async () => {
  const description = 'İ'.repeat(198) + '🍎';
  const {client, transport} = server({...response, description});
  await expect(client.registerInternalProduct({...input, description}))
    .resolves.toEqual({...response, description});
  expect(JSON.parse(jest.mocked(transport).mock.calls[0][1].body!).description)
    .toBe(description);
  expect(transport).toHaveBeenCalledTimes(1);
});
