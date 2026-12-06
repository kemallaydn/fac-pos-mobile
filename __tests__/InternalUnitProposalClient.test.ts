import {
  createPosApiClient, type HttpTransport, type InternalUnitProposalQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const originStoreId = '5642e806-7713-4f49-ad84-1d0fe41a73b5';
const id = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const id2 = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const input: InternalUnitProposalQuery = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, page: 0, limit: 2,
};
const item = {id, merchantId, originStoreId, unitCode: 'KG',
  dimension: 'MASS', proposedFractionalDigits: 3, status: 'PROPOSED_UNVERIFIED'};
const second = {id: id2, merchantId, originStoreId: storeId, unitCode: 'EA',
  dimension: 'COUNT', proposedFractionalDigits: 0, status: 'PROPOSED_UNVERIFIED'};
const data = {merchantId, storeId, page: 0, limit: 2,
  hasNext: false, units: [item, second]};
function server(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
}

test('manager explicitly reads unapproved merchant units with no conversion authority', async () => {
  const {transport, client} = server(data);
  await expect(client.listInternalUnitProposals(input)).resolves.toEqual(data);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-unit-proposals');
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId, storeId, page: '0', limit: '2',
  });
  expect(options.method).toBe('GET');
  expect(options.body).toBeUndefined();
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(data.units[0].originStoreId).not.toBe(storeId);
  expect(url).not.toMatch(/stock|price|scale|conversion|tax|payment|erp/i);
});

test('verified empty merchant unit history never fabricates approved units', async () => {
  const empty = {merchantId, storeId, page: 0, limit: 20,
    hasNext: false, units: []};
  const {transport, client} = server(empty);
  await expect(client.listInternalUnitProposals({
    accessToken: input.accessToken, merchantId, storeId,
  })).resolves.toEqual(empty);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input, merchantId: 'wrong'}, {...input, storeId: 'wrong'},
  {...input, page: -1}, {...input, page: 1001}, {...input, page: 1.5},
  {...input, page: NaN}, {...input, limit: 0}, {...input, limit: 51},
  {...input, accessToken: 'bearer\nX-Injection: yes'},
])('bad unit query is rejected without network: %#', async query => {
  const {client, transport} = server(data);
  await expect(client.listInternalUnitProposals(query))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['wrong merchant', {...data, merchantId: storeId}],
  ['wrong requesting store', {...data, storeId: merchantId}],
  ['wrong page', {...data, page: 1}],
  ['wrong limit', {...data, limit: 3}],
  ['APPROVED status', {...data, units: [{...item, status: 'APPROVED'}, second]}],
  ['foreign merchant row', {...data, units: [{...item, merchantId: storeId}, second]}],
  ['invalid originating store', {...data, units: [{...item, originStoreId: 'nope'}, second]}],
  ['invalid unit ID', {...data, units: [{...item, id: 'invalid'}, second]}],
  ['duplicate unit ids', {...data, units: [item, {...second, id}]}],
  ['duplicate unit code', {...data, units: [item, {...second, unitCode: 'KG'}]}],
  ['invalid code', {...data, units: [{...item, unitCode: 'kg '}, second]}],
  ['dimension invention', {...data, units: [{...item, dimension: 'LENGTH'}, second]}],
  ['decimal precision', {...data, units: [{...item, proposedFractionalDigits: 2.5}, second]}],
  ['negative precision', {...data, units: [{...item, proposedFractionalDigits: -1}, second]}],
  ['excess precision', {...data, units: [{...item, proposedFractionalDigits: 7}, second]}],
  ['fake conversion', {...data, units: [{...item, conversionRatio: 1000}, second]}],
  ['approved scale data', {...data, units: [{...item, certifiedScale: true}, second]}],
  ['fake stock data', {...data, stockBalance: 100}],
  ['unexpected proposal count', {...data, count: 2}],
  ['missing status', {...data, units: [{...item, status: undefined}, second]}],
  ['null response', null],
])('unverified unit parser rejects %s', async (_title, value) => {
  const {client} = server(value);
  await expect(client.listInternalUnitProposals(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [500, 'HTTP_ERROR'],
] as const)('HTTP %d never yields usable measurement', async (code, kind) => {
  const {transport, client} = server(data, code);
  await expect(client.listInternalUnitProposals(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network failure never fabricates unit conversion data or repeats GET', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.listInternalUnitProposals(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
