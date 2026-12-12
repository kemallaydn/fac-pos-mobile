import {
  createPosApiClient, type HttpTransport, type InternalCategoryProposalCreate,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const id = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const input: InternalCategoryProposalCreate = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId,
  code: 'FOOD', displayName: 'Gıda',
};
const receipt = {id, merchantId, originStoreId: storeId,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED'};
function server(body: unknown, status = 201) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  return {client, transport};
}
test('single manual POST sends only admin-scoped proposal identity, never approval', async () => {
  const {client, transport} = server(receipt);
  await expect(client.proposeInternalCategory(input)).resolves.toEqual(receipt);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-category-proposals');
  expect(options.method).toBe('POST');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(options.body!)).toEqual({
    merchantId, storeId, code: 'FOOD', displayName: 'Gıda',
  });
  expect(options.body).not.toMatch(/APPROVED|stock|price|tax|actorId|provider/i);
});

test.each([
  {...input, merchantId: 'foreign'},
  {...input, storeId: 'foreign'},
  {...input, code: 'food'},
  {...input, code: 'FOOD 2'},
  {...input, code: 'X'.repeat(33)},
  {...input, code: ''},
  {...input, displayName: ''},
  {...input, displayName: ' leading'},
  {...input, displayName: 'trailing '},
  {...input, displayName: 'line\nfeed'},
  {...input, displayName: 'x'.repeat(121)},
  {...input, displayName: 'Gı\ud800da'},
  {...input, displayName: 'Gı\udc00da'},
  {...input, displayName: 'Gı\u009fda'},
  {...input, accessToken: 'forged\nheader'},
])('malformed admin proposal never reaches network: %#', async bad => {
  const {client, transport} = server(receipt);
  await expect(client.proposeInternalCategory(bad))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {name: 'merchant swap', value: {...receipt, merchantId: storeId}},
  {name: 'store swap', value: {...receipt, originStoreId: merchantId}},
  {name: 'different code', value: {...receipt, code: 'OTHER'}},
  {name: 'different display name', value: {...receipt, displayName: 'Other'}},
  {name: 'APPROVED is prohibited', value: {...receipt, status: 'APPROVED'}},
  {name: 'price injection', value: {...receipt, priceMinor: '12000'}},
  {name: 'stock injection', value: {...receipt, stock: 100}},
  {name: 'client routing', value: {...receipt, source: 'ERP'}},
  {name: 'missing status', value: {...receipt, status: undefined}},
  {name: 'invalid id', value: {...receipt, id: 'invalid'}},
  {name: 'unexpected null', value: null},
])('invalid server $name always fails closed', async ({value}) => {
  const {client} = server(value);
  await expect(client.proposeInternalCategory(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'],
] as const)('HTTP %d fails without synthesized receipt', async (code, kind) => {
  const {client, transport} = server(receipt, code);
  await expect(client.proposeInternalCategory(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network failure never retries an ambiguous creation result', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('lost response');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.proposeInternalCategory(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('category proposal preserves exact Turkish and supplementary name at the bound', async () => {
  const displayName = 'Ş'.repeat(118) + '🍎';
  const {client, transport} = server({...receipt, displayName});
  await expect(client.proposeInternalCategory({...input, displayName}))
    .resolves.toEqual({...receipt, displayName});
  expect(JSON.parse(jest.mocked(transport).mock.calls[0][1].body!).displayName)
    .toBe(displayName);
});
