import {
  createPosApiClient, type HttpTransport,
  type InternalCategoryProposalProductQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const otherStore = '5642e806-7713-4f49-ad84-1d0fe41a73b5';
const categoryId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const otherCategory = '1965a3c3-976b-4bb8-9393-55a277945841';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const otherProduct = 'd17b706f-9725-4ce6-a8a4-2549cf1200ce';
const proposalId = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const secondProposal = '1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input: InternalCategoryProposalProductQuery = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, categoryId, page: 0, limit: 2,
};
const one = {proposalId, originStoreId: otherStore, productId,
  sku: 'SKU-APPLE', description: 'Elma', status: 'PROPOSED_UNVERIFIED'};
const two = {proposalId: secondProposal, originStoreId: storeId,
  productId: otherProduct, sku: 'SKU-PEAR', description: 'Armut',
  status: 'PROPOSED_UNVERIFIED'};
const page = {merchantId, storeId, categoryId,
  status: 'PROPOSED_UNVERIFIED', page: 0, limit: 2,
  hasNext: false, products: [one, two]};
function server(body: unknown, status = 200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300, json: async () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  return {transport, client};
}
test('manager requested unverified category products GET is exact scoped no-store read only',
  async () => {
    const {client, transport} = server(page);
    await expect(client.listInternalCategoryProposalProducts(input)).resolves.toEqual(page);
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, options] = jest.mocked(transport).mock.calls[0];
    expect(new URL(url).pathname).toBe(
      '/api/v1/internal-category-proposals/' + categoryId + '/products');
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      merchantId, storeId, page: '0', limit: '2',
    });
    expect(options.method).toBe('GET');
    expect(options.body).toBeUndefined();
    expect(options.redirect).toBe('error');
    expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
    expect(options.headers['Cache-Control']).toBe('no-store');
    expect(one.originStoreId).not.toBe(storeId);
    expect(JSON.stringify(page)).not.toMatch(/price|tax|stock|payment|approvedCategory/i);
  });

test('default page and empty unverified product links stay empty', async () => {
  const empty = {merchantId, storeId, categoryId, status: 'PROPOSED_UNVERIFIED',
    page: 0, limit: 20, hasNext: false, products: []};
  const {client, transport} = server(empty);
  await expect(client.listInternalCategoryProposalProducts({
    accessToken: input.accessToken, merchantId, storeId, categoryId,
  })).resolves.toEqual(empty);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input, merchantId: 'bad'},
  {...input, storeId: 'bad'},
  {...input, categoryId: 'bad'},
  {...input, page: -1}, {...input, page: 1001}, {...input, page: 0.5},
  {...input, limit: 0}, {...input, limit: 51}, {...input, limit: NaN},
  {...input, accessToken: 'bad\nAuthorization: hacked'},
])('bad category query blocks network: %#', async bad => {
  const {client, transport} = server(page);
  await expect(client.listInternalCategoryProposalProducts(bad))
    .rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['foreign merchant', {...page, merchantId: storeId}],
  ['foreign store', {...page, storeId: otherStore}],
  ['foreign category', {...page, categoryId: otherCategory}],
  ['approved root', {...page, status: 'APPROVED'}],
  ['incorrect page', {...page, page: 1}],
  ['incorrect limit', {...page, limit: 3}],
  ['invalid hasNext', {...page, products: [one], hasNext: true}],
  ['excess entries', {...page, products: [one, two, one]}],
  ['duplicate proposal', {...page, products: [one, {...two, proposalId}]}],
  ['duplicate product', {...page, products: [one, {...two, productId}]}],
  ['invalid origin store', {...page, products: [{...one, originStoreId: 'bad'}, two]}],
  ['invalid product ID', {...page, products: [{...one, productId: 'bad'}, two]}],
  ['invalid SKU', {...page, products: [{...one, sku: ''}, two]}],
  ['control SKU', {...page, products: [{...one, sku: 'bad\ncode'}, two]}],
  ['bad description', {...page, products: [{...one, description: ' Elma '}, two]}],
  ['isolated surrogate', {...page, products: [{...one, description: 'El\udc00ma'}, two]}],
  ['C1 control', {...page, products: [{...one, description: 'El\u0080ma'}, two]}],
  ['approved row', {...page, products: [{...one, status: 'APPROVED'}, two]}],
  ['price injection', {...page, products: [{...one, unitPriceMinor: '123'}, two]}],
  ['stock injection', {...page, products: [{...one, quantityAvailable: 5}, two]}],
  ['fake approved category', {...page, approved: true}],
  ['missing product list', {...page, products: undefined}],
  ['null response', null],
] as const)('rejects %s rather than publishing proposed category', async (_name, body) => {
  await expect(server(body).client.listInternalCategoryProposalProducts(input))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
});

test.each([[401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'],
  [404, 'HTTP_ERROR'], [500, 'HTTP_ERROR']] as const)(
  'HTTP %d fails closed as %s without retry', async (status, kind) => {
    const {client, transport} = server(page, status);
    await expect(client.listInternalCategoryProposalProducts(input))
      .rejects.toMatchObject({kind});
    expect(transport).toHaveBeenCalledTimes(1);
  });

test('lost connection does not retry or fabricate linked products', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({baseUrl: 'https://pos.example.test',
    transport, timeoutMs: 1000});
  await expect(client.listInternalCategoryProposalProducts(input))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
