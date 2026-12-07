import {
  createPosApiClient, type HttpTransport, type InternalStockObservationCreate,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const unitProposalId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const id = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const input: InternalStockObservationCreate = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId,
  productId, unitProposalId, quantityAtoms: 1000000000000,
};
const receipt = {id, merchantId, storeId, productId, unitProposalId,
  quantityAtoms: 1000000000000, status: 'PROPOSED_UNVERIFIED'};
function server(body: unknown, status = 201) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300,
    json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
}

test('manual append-only POST carries exact store/product/unit and integer atoms, no balance', async () => {
  const {client, transport} = server(receipt);
  await expect(client.proposeInternalStockObservation(input)).resolves.toEqual(receipt);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-stock-count-proposals');
  expect(new URL(url).search).toBe('');
  expect(options.method).toBe('POST');
  expect(options.redirect).toBe('error');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(options.body!)).toEqual({
    merchantId, storeId, productId, unitProposalId, quantityAtoms: 1000000000000,
  });
  expect(options.body).not.toMatch(/APPROVED|stockBalance|availability|reserve|price|payment|erp/i);
});

test.each([
  {...input, merchantId: 'not-uuid'}, {...input, storeId: 'not-uuid'},
  {...input, productId: 'not-uuid'}, {...input, unitProposalId: 'not-uuid'},
  {...input, quantityAtoms: -1}, {...input, quantityAtoms: 1000000000001},
  {...input, quantityAtoms: NaN}, {...input, quantityAtoms: 1.5},
  {...input, quantityAtoms: Number.MAX_SAFE_INTEGER + 1},
  {...input, quantityAtoms: '1500' as unknown as number},
  {...input, accessToken: 'bad\nX-Session: other'},
])('malformed count proposal never reaches network: %#', async invalid => {
  const {client, transport} = server(receipt);
  await expect(client.proposeInternalStockObservation(invalid))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['APPROVED status', {...receipt, status: 'APPROVED'}],
  ['other merchant', {...receipt, merchantId: storeId}],
  ['other store', {...receipt, storeId: merchantId}],
  ['other product', {...receipt, productId: merchantId}],
  ['other unit', {...receipt, unitProposalId: merchantId}],
  ['wrong atoms', {...receipt, quantityAtoms: 1499}],
  ['fake available stock', {...receipt, available: 1500}],
  ['stock balance', {...receipt, currentStock: 1500}],
  ['scale calibration', {...receipt, calibrated: true}],
  ['APPROVED unit', {...receipt, approvedUnit: 'KG'}],
  ['invalid ID', {...receipt, id: 'bad'}],
  ['missing status', {...receipt, status: undefined}],
  ['null', null],
])('unknown write result %s never authorizes inventory', async (_title, value) => {
  const {client} = server(value);
  await expect(client.proposeInternalStockObservation(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([
  [401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'],
] as const)('HTTP %d is denied, not a count receipt', async (code, kind) => {
  const {client, transport} = server(receipt, code);
  await expect(client.proposeInternalStockObservation(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('lost response never retries append-only observation', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.proposeInternalStockObservation(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
