import {
  createPosApiClient, type HttpTransport, type InternalStockObservationComparisonQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const unitProposalId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const fromId = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const toId = 'b55c6a74-a75a-4fbd-a39a-809590faf245';
const input: InternalStockObservationComparisonQuery = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, fromId, toId,
};
const result = {merchantId, storeId, productId, unitProposalId, fromId, toId,
  fromCountAtoms: 40, toCountAtoms: 3, deltaCountAtoms: -37,
  status: 'COMPARISON_ONLY_UNVERIFIED'};
function server(data: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300, json: async () => data,
  }));
  return {client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  }), transport};
}

test('manual comparison GET is scoped, bearer-only, no-store and signed', async () => {
  const {client, transport} = server(result);
  await expect(client.compareInternalStockObservations(input)).resolves.toEqual(result);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  const uri = new URL(url);
  expect(transport).toHaveBeenCalledTimes(1);
  expect(uri.pathname).toBe('/api/v1/internal-stock-count-proposals/compare');
  expect(Object.fromEntries(uri.searchParams)).toEqual({merchantId, storeId, fromId, toId});
  expect(options.method).toBe('GET');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(options.redirect).toBe('error');
  expect(options.body).toBeUndefined();
  expect(url).not.toMatch(/stockBalance|availability|reservation|price|tax|payment|erp/i);
});

test('negative, positive and max bounded deltas preserve orientation without stock movement', async () => {
  const pos = {...result, fromId: toId, toId: fromId,
    fromCountAtoms: 3, toCountAtoms: 40, deltaCountAtoms: 37};
  const {client} = server(pos);
  await expect(client.compareInternalStockObservations({
    ...input, fromId: toId, toId: fromId,
  })).resolves.toEqual(pos);
  const extreme = {...result, fromCountAtoms: 1000000000000,
    toCountAtoms: 0, deltaCountAtoms: -1000000000000};
  await expect(server(extreme).client.compareInternalStockObservations(input))
    .resolves.toEqual(extreme);
});

test.each([
  {...input, merchantId: 'foreign'},
  {...input, storeId: 'foreign'},
  {...input, fromId: 'invalid'},
  {...input, toId: 'invalid'},
  {...input, toId: fromId},
  {...input, toId: fromId.toUpperCase()},
  {...input, accessToken: 'Bearer\nInjected: yes'},
  {...input, accessToken: ''},
])('malformed/same IDs and forged token never reach server: %#', async request => {
  const {client, transport} = server(result);
  await expect(client.compareInternalStockObservations(request))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['wrong merchant', {...result, merchantId: storeId}],
  ['wrong store', {...result, storeId: merchantId}],
  ['wrong from ID', {...result, fromId: toId}],
  ['wrong to ID', {...result, toId: fromId}],
  ['wrong product ID', {...result, productId: 'invalid'}],
  ['wrong unit ID', {...result, unitProposalId: 'invalid'}],
  ['invented stock balance', {...result, stockBalance: 20}],
  ['invented price', {...result, priceMinor: 10}],
  ['invented reservation', {...result, reserved: true}],
  ['invented approved unit', {...result, approvedUnit: 'EA'}],
  ['fake payment', {...result, paymentReady: true}],
  ['APPROVED state', {...result, status: 'APPROVED'}],
  ['raw string atoms', {...result, toCountAtoms: '3'}],
  ['fractional count', {...result, toCountAtoms: 3.5}],
  ['negative from count', {...result, fromCountAtoms: -1}],
  ['oversized to count', {...result, toCountAtoms: 1000000000001}],
  ['unsigned delta', {...result, deltaCountAtoms: 37}],
  ['bad arithmetic', {...result, deltaCountAtoms: -38}],
  ['float delta', {...result, deltaCountAtoms: -37.5}],
  ['missing delta', {...result, deltaCountAtoms: undefined}],
  ['empty body', null],
])('invalid %s observation response fails closed', async (_name, data) => {
  await expect(server(data).client.compareInternalStockObservations(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [500, 'HTTP_ERROR'], [201, 'HTTP_ERROR'],
] as const)('HTTP %d comparison is denied, never stock authority (%s)', async (code, kind) => {
  const {client, transport} = server(result, code);
  await expect(client.compareInternalStockObservations(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network loss never retries or converts observation to stock', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.compareInternalStockObservations(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
