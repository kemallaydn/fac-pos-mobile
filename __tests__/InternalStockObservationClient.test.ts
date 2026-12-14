import {
  createPosApiClient, type HttpTransport, type InternalStockObservationQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const unitProposalId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const id = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const input: InternalStockObservationQuery = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, page: 0, limit: 2,
};
const item = {id, merchantId, storeId, productId, unitProposalId,
  quantityAtoms: 1000000000000, status: 'PROPOSED_UNVERIFIED'};
const data = {merchantId, storeId, page: 0, limit: 2,
  hasNext: false, observations: [item]};
function server(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
}

test('manual GET returns only historical store-scoped observation atoms, never live stock', async () => {
  const {client, transport} = server(data);
  await expect(client.listInternalStockObservations(input)).resolves.toEqual(data);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-stock-count-proposals');
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId, storeId, page: '0', limit: '2',
  });
  expect(options.method).toBe('GET');
  expect(options.redirect).toBe('error');
  expect(options.body).toBeUndefined();
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(url).not.toMatch(/balance|available|reservation|price|tax|sale|erp/i);
});

test('default empty page is verified without inventing a balance', async () => {
  const empty = {merchantId, storeId, page: 0, limit: 20,
    hasNext: false, observations: []};
  const {client, transport} = server(empty);
  await expect(client.listInternalStockObservations({
    accessToken: input.accessToken, merchantId, storeId,
  })).resolves.toEqual(empty);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input, merchantId: 'bad'},
  {...input, storeId: 'bad'},
  {...input, page: -1}, {...input, page: 1001},
  {...input, page: NaN}, {...input, page: 1.5},
  {...input, limit: 0}, {...input, limit: 51},
  {...input, accessToken: 'Header\nInjection'},
])('invalid read scope cannot reach transport: %#', async query => {
  const {client, transport} = server(data);
  await expect(client.listInternalStockObservations(query))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['foreign merchant', {...data, merchantId: storeId}],
  ['foreign store', {...data, storeId: merchantId}],
  ['offset mismatch', {...data, page: 1}],
  ['unexpected limit', {...data, limit: 3}],
  ['invented total', {...data, stockTotal: 100}],
  ['live stock', {...data, observations: [{...item, availableQuantity: 100}]}],
  ['negative atoms', {...data, observations: [{...item, quantityAtoms: -1}]}],
  ['fractional atoms', {...data, observations: [{...item, quantityAtoms: 3.5}]}],
  ['excess atoms', {...data, observations: [{...item, quantityAtoms: 1000000000001}]}],
  ['string atoms', {...data, observations: [{...item, quantityAtoms: '100'}]}],
  ['APPROVED status', {...data, observations: [{...item, status: 'APPROVED'}]}],
  ['cross-store item', {...data, observations: [{...item, storeId: merchantId}]}],
  ['cross-merchant item', {...data, observations: [{...item, merchantId: storeId}]}],
  ['invalid product', {...data, observations: [{...item, productId: 'bad'}]}],
  ['invalid unit', {...data, observations: [{...item, unitProposalId: 'bad'}]}],
  ['duplicate IDs', {...data, observations: [item, {...item}]}],
  ['extra row', {...data, observations: [item, item, item]}],
  ['missing status', {...data, observations: [{...item, status: undefined}]}],
  ['null response', null],
])('unverified stock reader rejects %s', async (_title, body) => {
  const {client} = server(body);
  await expect(client.listInternalStockObservations(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [500, 'HTTP_ERROR'],
] as const)('HTTP %d never produces stock evidence', async (status, kind) => {
  const {client, transport} = server(data, status);
  await expect(client.listInternalStockObservations(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('offline does not produce a cached or guessed stock observation', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.listInternalStockObservations(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('exact server dimension pair is encoded together and accepts case-insensitive matching rows', async () => {
  const {client, transport} = server(data);
  const query = {...input, productId: productId.toUpperCase(), unitProposalId};
  await expect(client.listInternalStockObservations(query)).resolves.toEqual(data);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId, storeId, page: '0', limit: '2',
    productId: query.productId, unitProposalId,
  });
  expect(options.method).toBe('GET');
  expect(options.body).toBeUndefined();
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([
  {...input, productId},
  {...input, unitProposalId},
  {...input, productId: '', unitProposalId},
  {...input, productId, unitProposalId: 'bad'},
  {...input, productId: '1-1-1-1-1', unitProposalId},
  {...input, productId: null, unitProposalId} as unknown as InternalStockObservationQuery,
])('partial or malformed dimension pair is rejected before transport: %#', async query => {
  const {client, transport} = server(data);
  await expect(client.listInternalStockObservations(query))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {...item, productId: merchantId},
  {...item, unitProposalId: storeId},
])('server-filtered reader rejects a valid UUID belonging to the wrong dimension: %#', async row => {
  const {client, transport} = server({...data, observations: [row]});
  await expect(client.listInternalStockObservations({...input, productId, unitProposalId}))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('empty filtered page is not interpreted as a live stock balance', async () => {
  const empty = {...data, observations: []};
  const {client, transport} = server(empty);
  await expect(client.listInternalStockObservations({...input, productId, unitProposalId}))
    .resolves.toEqual(empty);
  expect(transport).toHaveBeenCalledTimes(1);
});
