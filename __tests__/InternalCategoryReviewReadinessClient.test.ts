import {
  createPosApiClient, type HttpTransport, type InternalCategoryReviewReadinessQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const categoryId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const foreign = '5642e806-7713-4f49-ad84-1d0fe41a73b5';
const input = {accessToken: 'MEMORY_TOKEN', merchantId, storeId, categoryId};
const readiness = {merchantId, storeId, categoryId, expectedVersion: '0',
  status: 'REVIEW_ONLY_UNVERIFIED'};

function server(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300, json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  })};
}

test('readiness is one scoped authenticated no-store GET without request body', async () => {
  const {client, transport} = server(readiness);
  await expect(client.getInternalCategoryReviewReadiness(input)).resolves.toEqual(readiness);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, opts] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-category-proposals/' + categoryId + '/reviews/readiness');
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({merchantId, storeId});
  expect(opts.method).toBe('GET');
  expect(opts.body).toBeUndefined();
  expect(opts.redirect).toBe('error');
  expect(opts.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(opts.headers['Cache-Control']).toBe('no-store');
});

test.each(['0', '1', '999999999999'])('accepts canonical version %s', async expectedVersion => {
  const result = {...readiness, expectedVersion};
  await expect(server(result).client.getInternalCategoryReviewReadiness(input))
    .resolves.toEqual(result);
});

test.each([
  {...input, merchantId: 'bad'}, {...input, storeId: 'bad'}, {...input, categoryId: 'bad'},
  {...input, categoryId: categoryId + '\n'}, {...input, accessToken: ''},
  {...input, accessToken: 'bad\nAuthorization: injected'}, null,
])('invalid readiness scope blocks transport %#', async value => {
  const {client, transport} = server(readiness);
  await expect(client.getInternalCategoryReviewReadiness(value as InternalCategoryReviewReadinessQuery))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  null, [], {}, {...readiness, merchantId: foreign}, {...readiness, storeId: foreign},
  {...readiness, categoryId: foreign}, {...readiness, expectedVersion: 0},
  {...readiness, expectedVersion: '01'}, {...readiness, expectedVersion: '-1'},
  {...readiness, expectedVersion: '1.0'}, {...readiness, expectedVersion: '1\n'},
  {...readiness, expectedVersion: '1000000000000'}, {...readiness, expectedVersion: ''},
  {...readiness, status: 'APPROVED'}, {...readiness, eligible: true},
  {...readiness, proposerId: foreign}, {...readiness, requestId: foreign},
])('nonmatching or malformed readiness fails closed %#', async value => {
  const {client, transport} = server(value);
  await expect(client.getInternalCategoryReviewReadiness(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([[401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'], [201, 'HTTP_ERROR']] as const)(
  'HTTP %d cannot infer eligibility or retry', async (status, kind) => {
    const {client, transport} = server(readiness, status);
    await expect(client.getInternalCategoryReviewReadiness(input)).rejects.toMatchObject({kind, status});
    expect(transport).toHaveBeenCalledTimes(1);
  },
);

test('response validation uses the original dispatched scope after caller changes it', async () => {
  let complete!: (value: unknown) => void;
  const body = new Promise<unknown>(resolve => {complete = resolve;});
  const transport: HttpTransport = jest.fn(async () => ({status: 200, ok: true, json: () => body}));
  const client = createPosApiClient({baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000});
  const mutable = {...input};
  const pending = client.getInternalCategoryReviewReadiness(mutable);
  mutable.storeId = foreign;
  mutable.categoryId = foreign;
  complete(readiness);
  await expect(pending).resolves.toEqual(readiness);
  expect(transport).toHaveBeenCalledTimes(1);
});

test('network failure and hard timeout do not trigger a fallback request', async () => {
  const offline: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const stalled: HttpTransport = jest.fn(async () => new Promise<never>(() => {}));
  await expect(createPosApiClient({baseUrl: 'https://pos.example.test', transport: offline, timeoutMs: 1000})
    .getInternalCategoryReviewReadiness(input)).rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  await expect(createPosApiClient({baseUrl: 'https://pos.example.test', transport: stalled, timeoutMs: 100})
    .getInternalCategoryReviewReadiness(input)).rejects.toMatchObject({kind: 'TIMEOUT'});
  expect(offline).toHaveBeenCalledTimes(1);
  expect(stalled).toHaveBeenCalledTimes(1);
});
