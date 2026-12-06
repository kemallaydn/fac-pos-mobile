import {
  createPosApiClient, type HttpTransport,
  type InternalProductCategoryProposalCreate,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const categoryId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const id = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const input: InternalProductCategoryProposalCreate = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, productId, categoryId,
};
const receipt = {id, merchantId, originStoreId: storeId, productId,
  categoryId, status: 'PROPOSED_UNVERIFIED'};
function server(body: unknown, status = 201) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300, json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
}

test('explicit association POST contains only tenant scope and category ID, not price/stock', async () => {
  const {client, transport} = server(receipt);
  await expect(client.proposeInternalProductCategory(input)).resolves.toEqual(receipt);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-category-proposals/products/' + productId);
  expect(new URL(url).search).toBe('');
  expect(options.method).toBe('POST');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(options.body!)).toEqual({merchantId, storeId, categoryId});
  expect(options.body).not.toMatch(/stock|price|tax|approval|actor|source|erp/i);
});

test.each([
  {...input, merchantId: 'invalid'},
  {...input, storeId: 'invalid'},
  {...input, productId: 'invalid'},
  {...input, categoryId: 'invalid'},
  {...input, categoryId: ''},
  {...input, accessToken: 'bad\nBearer: nope'},
])('invalid identity blocks the association POST before transport: %#', async bad => {
  const {client, transport} = server(receipt);
  await expect(client.proposeInternalProductCategory(bad))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['approved status', {...receipt, status: 'APPROVED'}],
  ['other merchant', {...receipt, merchantId: storeId}],
  ['other origin store', {...receipt, originStoreId: merchantId}],
  ['different product', {...receipt, productId: merchantId}],
  ['different category', {...receipt, categoryId: merchantId}],
  ['invalid ID', {...receipt, id: 'invalid'}],
  ['priced receipt', {...receipt, priceMinor: '1200'}],
  ['stock receipt', {...receipt, stock: 10}],
  ['external routing receipt', {...receipt, provider: 'ERP'}],
  ['missing status', {...receipt, status: undefined}],
  ['null', null],
])('unexpected %s fails closed', async (_title, body) => {
  const {client} = server(body);
  await expect(client.proposeInternalProductCategory(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'],
] as const)('HTTP %d is an error and is not retried', async (status, kind) => {
  const {client, transport} = server(receipt, status);
  await expect(client.proposeInternalProductCategory(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('lost response is not retried, outcome remains UNKNOWN', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.proposeInternalProductCategory(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
