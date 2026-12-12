import {
  createPosApiClient, type HttpTransport, type InternalCategoryProposalQuery,
  PosApiFailure,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const otherStore = '5642e806-7713-4f49-ad84-1d0fe41a73b5';
const id1 = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const id2 = '1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input: InternalCategoryProposalQuery = {
  accessToken: 'IN_MEMORY_ONLY', merchantId, storeId, page: 0, limit: 2,
};
const one = {id: id1, merchantId, originStoreId: otherStore,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED'};
const two = {id: id2, merchantId, originStoreId: storeId,
  code: 'DRINKS', displayName: 'İçecek', status: 'PROPOSED_UNVERIFIED'};
const page = {merchantId, storeId, page: 0, limit: 2, hasNext: false,
  categories: [one, two]};

function server(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  return {client, transport};
}

test('only explicit verified GET lists unapproved categories without financial authority', async () => {
  const {client, transport} = server(page);
  await expect(client.listInternalCategoryProposals(input)).resolves.toEqual(page);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-category-proposals');
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId, storeId, page: '0', limit: '2',
  });
  expect(url).not.toMatch(/price|stock|tax|sale|erp|provider/i);
  expect(options.method).toBe('GET');
  expect(options.redirect).toBe('error');
  expect(options.body).toBeUndefined();
  expect(options.headers.Authorization).toBe('Bearer IN_MEMORY_ONLY');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(one.originStoreId).not.toBe(storeId);
});

test('default bounded page and verified empty are not inferred from network failure', async () => {
  const empty = {merchantId, storeId, page: 0, limit: 20,
    hasNext: false, categories: []};
  const {client, transport} = server(empty);
  await expect(client.listInternalCategoryProposals({
    accessToken: input.accessToken, merchantId, storeId,
  })).resolves.toEqual(empty);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input, merchantId: 'INVALID'},
  {...input, storeId: 'INVALID'},
  {...input, page: -1}, {...input, page: 1001},
  {...input, page: 1.5}, {...input, limit: 0},
  {...input, limit: 51}, {...input, limit: NaN},
  {...input, accessToken: 'Bearer\nInjected: yes'},
])('malformed category query never sends data: %#', async bad => {
  const {client, transport} = server(page);
  await expect(client.listInternalCategoryProposals(bad))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {name: 'cross merchant page', value: {...page, merchantId: otherStore}},
  {name: 'cross store page', value: {...page, storeId: otherStore}},
  {name: 'wrong offset', value: {...page, page: 1}},
  {name: 'wrong limit', value: {...page, limit: 3}},
  {name: 'APPROVED status', value: {...page, categories: [{...one, status: 'APPROVED'}, two]}},
  {name: 'live price injection', value: {...page, categories: [{...one, unitPriceMinor: '100'}, two]}},
  {name: 'stock injection', value: {...page, categories: [{...one, stock: 15}, two]}},
  {name: 'ERP field', value: {...page, sourceType: 'ERP'}},
  {name: 'cross merchant category', value: {...page, categories: [{...one, merchantId: storeId}, two]}},
  {name: 'invalid origin store', value: {...page, categories: [{...one, originStoreId: 'none'}, two]}},
  {name: 'invalid category ID', value: {...page, categories: [{...one, id: 'bad'}, two]}},
  {name: 'duplicate category IDs', value: {...page, categories: [one, {...two, id: id1}]}},
  {name: 'duplicate category code', value: {...page, categories: [one, {...two, code: 'FOOD'}]}},
  {name: 'invalid code', value: {...page, categories: [{...one, code: 'bad code'}, two]}},
  {name: 'invalid description', value: {...page, categories: [{...one, displayName: ' Food '}, two]}},
  {name: 'isolated surrogate', value: {...page, categories: [{...one, displayName: 'Gı\ud800da'}, two]}},
  {name: 'C1 control', value: {...page, categories: [{...one, displayName: 'Gı\u009fda'}, two]}},
  {name: 'too many', value: {...page, categories: [one, two, {...one, id: otherStore}]}},
  {name: 'extra count', value: {...page, count: 2}},
  {name: 'missing status', value: {...page, categories: [{id: id1, merchantId,
    originStoreId: storeId, code: 'FOOD', displayName: 'Food'}, two]}},
  {name: 'null body', value: null},
])('rejects $name, never silently approves proposal', async ({value}) => {
  const {client} = server(value);
  await expect(client.listInternalCategoryProposals(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [500, 'HTTP_ERROR'],
] as const)('status %d fails closed with %s', async (status, kind) => {
  const {client} = server(page, status);
  await expect(client.listInternalCategoryProposals(input))
    .rejects.toMatchObject({kind});
});

test('offline does not synthesize a proposal or auto-retry', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  const result = await client.listInternalCategoryProposals(input)
    .catch(error => error) as PosApiFailure;
  expect(result.kind).toBe('NETWORK_UNAVAILABLE');
  expect(transport).toHaveBeenCalledTimes(1);
});
