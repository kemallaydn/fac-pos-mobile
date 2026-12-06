import {
  createPosApiClient, type HttpTransport, type InternalUnitProposalCreate,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const id = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const input: InternalUnitProposalCreate = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId,
  unitCode: 'KG', dimension: 'MASS', proposedFractionalDigits: 3,
};
const receipt = {id, merchantId, originStoreId: storeId,
  unitCode: 'KG', dimension: 'MASS', proposedFractionalDigits: 3,
  status: 'PROPOSED_UNVERIFIED'};
function server(body: unknown, status = 201) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
}

test('only explicit POST unapproved unit code/dimension/digits without stock authority', async () => {
  const {transport, client} = server(receipt);
  await expect(client.proposeInternalUnit(input)).resolves.toEqual(receipt);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-unit-proposals');
  expect(new URL(url).search).toBe('');
  expect(options.method).toBe('POST');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(options.body!)).toEqual({
    merchantId, storeId, unitCode: 'KG', dimension: 'MASS',
    proposedFractionalDigits: 3,
  });
  expect(options.body).not.toMatch(/APPROVED|price|stock|scale|conversion|actorId|provider/i);
});

test.each([
  {...input, merchantId: 'invalid'}, {...input, storeId: 'invalid'},
  {...input, unitCode: 'kg'}, {...input, unitCode: 'KG 2'},
  {...input, unitCode: 'X'.repeat(17)}, {...input, unitCode: ''},
  {...input, dimension: 'LENGTH' as 'MASS'},
  {...input, proposedFractionalDigits: -1},
  {...input, proposedFractionalDigits: 7},
  {...input, proposedFractionalDigits: 1.5},
  {...input, proposedFractionalDigits: NaN},
  {...input, accessToken: 'bad\nAuthorization: other'},
])('malformed unverified unit creation never reaches server: %#', async invalid => {
  const {transport, client} = server(receipt);
  await expect(client.proposeInternalUnit(invalid))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['APPROVED unit', {...receipt, status: 'APPROVED'}],
  ['other merchant', {...receipt, merchantId: storeId}],
  ['other origin store', {...receipt, originStoreId: merchantId}],
  ['different unit', {...receipt, unitCode: 'EA'}],
  ['different dimension', {...receipt, dimension: 'VOLUME'}],
  ['different precision', {...receipt, proposedFractionalDigits: 2}],
  ['invented stock', {...receipt, stockBalance: 100}],
  ['invented scale', {...receipt, calibrated: true}],
  ['unit conversion', {...receipt, conversionRate: 1000}],
  ['bad UUID', {...receipt, id: 'invalid'}],
  ['missing status', {...receipt, status: undefined}],
  ['null', null],
])('invalid response %s cannot certify units', async (_title, body) => {
  const {client} = server(body);
  await expect(client.proposeInternalUnit(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'],
] as const)('HTTP %d never synthesizes unverified unit receipt', async (status, kind) => {
  const {client, transport} = server(receipt, status);
  await expect(client.proposeInternalUnit(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network timeout is not automatically replayed', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.proposeInternalUnit(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
