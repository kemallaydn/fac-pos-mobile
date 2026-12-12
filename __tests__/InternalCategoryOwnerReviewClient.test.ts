import {
  createPosApiClient, type HttpTransport, type InternalCategoryReviewQuery,
  type InternalCategoryReviewSubmission,
} from '../src/infrastructure/http/PosApiClient';

const merchantId='934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId='cc4b5231-5f62-44ea-903d-d1467adf5d35';
const otherStore='5642e806-7713-4f49-ad84-1d0fe41a73b5';
const categoryId='0b1a58e2-af24-49ef-b802-aa35ece0301e';
const otherCategory='1965a3c3-976b-4bb8-9393-55a277945841';
const requestId='6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const secondId='1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input:InternalCategoryReviewQuery={
  accessToken:'MEMORY_TOKEN',merchantId,storeId,categoryId,page:0,limit:2,
};
const first={requestId,merchantId,storeId:otherStore,categoryId,
  version:'2',decision:'READY_FOR_FURTHER_VERIFICATION',
  status:'REVIEW_ONLY_UNVERIFIED',recordedAt:'2026-12-08T12:00:00Z'};
const second={...first,requestId:secondId,storeId,
  version:'1',decision:'NEEDS_REVISION',recordedAt:'2026-12-07T12:00:00Z'};
const page={merchantId,storeId,categoryId,categoryStatus:'PROPOSED_UNVERIFIED',
  page:0,limit:2,hasNext:false,reviews:[first,second]};
function server(body:unknown,status=200){
  const transport:HttpTransport=jest.fn(async()=>({
    status,ok:status>=200&&status<300,json:async()=>body,
  }));
  return {transport,client:createPosApiClient({
    baseUrl:'https://pos.example.test',transport,timeoutMs:1000,
  })};
}

test('strict manual reviewer history GET: scoped, no-store and no approval',async()=>{
  const {client,transport}=server(page);
  await expect(client.listInternalCategoryOwnerReviews(input)).resolves.toEqual(page);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe(
    '/api/v1/internal-category-proposals/'+categoryId+'/reviews');
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId,storeId,page:'0',limit:'2',
  });
  expect(opts.method).toBe('GET');
  expect(opts.body).toBeUndefined();
  expect(opts.redirect).toBe('error');
  expect(opts.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(first.storeId).not.toBe(storeId);
  expect(JSON.stringify(page)).not.toMatch(/approval|price|tax|stock|payment/i);
});

test('empty unverified review history does not infer readiness',async()=>{
  const empty={merchantId,storeId,categoryId,categoryStatus:'PROPOSED_UNVERIFIED',
    page:0,limit:20,hasNext:false,reviews:[]};
  const {client,transport}=server(empty);
  await expect(client.listInternalCategoryOwnerReviews({
    accessToken:input.accessToken,merchantId,storeId,categoryId,
  })).resolves.toEqual(empty);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input,merchantId:'bad'},{...input,storeId:'bad'},
  {...input,categoryId:'bad'},{...input,page:-1},
  {...input,page:1001},{...input,page:0.4},
  {...input,limit:0},{...input,limit:51},{...input,limit:NaN},
  {...input,accessToken:'inj\nAuthorization: hacked'},
])('invalid history read blocks network: %#',async bad=>{
  const {client,transport}=server(page);
  await expect(client.listInternalCategoryOwnerReviews(bad))
    .rejects.toMatchObject({kind:'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['foreign merchant',{...page,merchantId:storeId}],
  ['foreign store',{...page,storeId:otherStore}],
  ['foreign category',{...page,categoryId:otherCategory}],
  ['approved category',{...page,categoryStatus:'APPROVED'}],
  ['bad page',{...page,page:1}],['bad limit',{...page,limit:3}],
  ['short next page',{...page,reviews:[first],hasNext:true}],
  ['excess rows',{...page,reviews:[first,second,first]}],
  ['duplicate request',{...page,reviews:[first,{...second,requestId}]}],
  ['duplicate version',{...page,reviews:[first,{...second,version:'2'}]}],
  ['out-of-order version',{...page,reviews:[second,first]}],
  ['foreign row merchant',{...page,reviews:[{...first,merchantId:storeId},second]}],
  ['foreign row category',{...page,reviews:[{...first,categoryId:otherCategory},second]}],
  ['invalid history store',{...page,reviews:[{...first,storeId:'bad'},second]}],
  ['invalid review id',{...page,reviews:[{...first,requestId:'bad'},second]}],
  ['invalid version',{...page,reviews:[{...first,version:'01'},second]}],
  ['version 0',{...page,reviews:[{...first,version:'0'},second]}],
  ['overflow version',{...page,reviews:[{...first,version:'1000000000001'},second]}],
  ['non-review decision',{...page,reviews:[{...first,decision:'APPROVED'},second]}],
  ['trusted status injection',{...page,reviews:[{...first,status:'OWNER_APPROVED'},second]}],
  ['invalid time',{...page,reviews:[{...first,recordedAt:'BAD'},second]}],
  ['invalid calendar date',{...page,reviews:[{...first,recordedAt:'2026-02-30T12:00:00Z'},second]}],
  ['invalid midnight',{...page,reviews:[{...first,recordedAt:'2026-12-08T24:00:00Z'},second]}],
  ['date without time',{...page,reviews:[{...first,recordedAt:'2026-12-08'},second]}],
  ['unexpected field',{...page,reviews:[{...first,unitPriceMinor:'100'},second]}],
  ['approved root flag',{...page,approved:true}],
  ['missing list',{...page,reviews:undefined}],['null',null],
] as const)('rejects %s with no invented approval',async(_name,body)=>{
  await expect(server(body).client.listInternalCategoryOwnerReviews(input))
    .rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test.each([[401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
  [404,'HTTP_ERROR'],[409,'HTTP_ERROR'],[500,'HTTP_ERROR']] as const)(
  'HTTP %d: %s and no automatic retry',async(status,kind)=>{
    const {client,transport}=server(page,status);
    await expect(client.listInternalCategoryOwnerReviews(input))
      .rejects.toMatchObject({kind});
    expect(transport).toHaveBeenCalledTimes(1);
  });

test('offline history stays network unavailable without fallback',async()=>{
  const transport:HttpTransport=jest.fn(async()=>{throw new Error('offline');});
  const client=createPosApiClient({
    baseUrl:'https://pos.example.test',transport,timeoutMs:1000,
  });
  await expect(client.listInternalCategoryOwnerReviews(input))
    .rejects.toMatchObject({kind:'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

const submission: InternalCategoryReviewSubmission = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, categoryId,
  requestId, expectedVersion: '1', decision: 'READY_FOR_FURTHER_VERIFICATION',
};
const createdReview = {...first, storeId};

test.each([[201, false], [200, true]] as const)(
  'explicit review evidence POST %d binds replay flag and exact body', async (status, replayed) => {
    const receipt = {review: createdReview, replayed};
    const {client, transport} = server(receipt, status);
    await expect(client.submitInternalCategoryOwnerReview(submission)).resolves.toEqual(receipt);
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, opts] = jest.mocked(transport).mock.calls[0];
    expect(url).toBe('https://pos.example.test/api/v1/internal-category-proposals/' +
      categoryId + '/reviews');
    expect(opts.method).toBe('POST');
    expect(opts.headers['Cache-Control']).toBe('no-store');
    expect(opts.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
    expect(opts.redirect).toBe('error');
    expect(JSON.parse(opts.body!)).toEqual({
      merchantId, storeId, requestId, expectedVersion: '1',
      decision: 'READY_FOR_FURTHER_VERIFICATION',
    });
  },
);

test.each([['0', '1'], ['999999999999', '1000000000000']] as const)(
  'exact canonical version boundary %s', async (expectedVersion, version) => {
    const receipt = {review: {...createdReview, version, decision: 'NEEDS_REVISION'},
      replayed: false};
    const {client} = server(receipt, 201);
    await expect(client.submitInternalCategoryOwnerReview({
      ...submission, expectedVersion, decision: 'NEEDS_REVISION',
    })).resolves.toEqual(receipt);
  },
);

test.each([
  {...submission, merchantId: 'bad'}, {...submission, storeId: 'bad'},
  {...submission, categoryId: 'bad'}, {...submission, requestId: 'bad'},
  {...submission, requestId: requestId + '\n'},
  {...submission, expectedVersion: '01'}, {...submission, expectedVersion: '-1'},
  {...submission, expectedVersion: '1.0'}, {...submission, expectedVersion: '1\n'},
  {...submission, expectedVersion: '1000000000000'},
  {...submission, expectedVersion: 1}, {...submission, decision: 'APPROVED'},
  {...submission, accessToken: 'bad\nAuthorization: injected'},
])('malformed submission sends no request %#', async invalid => {
  const {client, transport} = server({}, 201);
  await expect(client.submitInternalCategoryOwnerReview(
    invalid as InternalCategoryReviewSubmission,
  )).rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  [200, {review: createdReview, replayed: false}],
  [201, {review: createdReview, replayed: true}],
  [201, {review: createdReview, replayed: 'false'}],
  [201, {review: {...createdReview, requestId: secondId}, replayed: false}],
  [201, {review: {...createdReview, merchantId: storeId}, replayed: false}],
  [201, {review: {...createdReview, storeId: otherStore}, replayed: false}],
  [201, {review: {...createdReview, categoryId: otherCategory}, replayed: false}],
  [201, {review: {...createdReview, version: '1'}, replayed: false}],
  [201, {review: {...createdReview, version: '02'}, replayed: false}],
  [201, {review: {...createdReview, decision: 'NEEDS_REVISION'}, replayed: false}],
  [201, {review: {...createdReview, status: 'APPROVED'}, replayed: false}],
  [201, {review: {...createdReview, recordedAt: 'invalid'}, replayed: false}],
  [201, {review: {...createdReview, recordedAt: '2026-02-30T12:00:00Z'}, replayed: false}],
  [201, {review: {...createdReview, recordedAt: '2026-12-08T24:00:00Z'}, replayed: false}],
  [201, {review: {...createdReview, recordedAt: '2026-12-08'}, replayed: false}],
  [201, {review: {...createdReview, unitPriceMinor: '100'}, replayed: false}],
  [201, {review: createdReview, replayed: false, approved: true}],
  [201, null],
] as const)('rejects unbound or inconsistent receipt %#', async (status, body) => {
  const {client, transport} = server(body, status);
  await expect(client.submitInternalCategoryOwnerReview(submission))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([[401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'], [202, 'HTTP_ERROR']] as const)(
  'submission HTTP %d does not retry or fabricate a receipt', async (status, kind) => {
    const {client, transport} = server({review: createdReview, replayed: false}, status);
    await expect(client.submitInternalCategoryOwnerReview(submission))
      .rejects.toMatchObject({kind, status});
    expect(transport).toHaveBeenCalledTimes(1);
  },
);

test('receipt is bound to the dispatched fields, not later caller edits', async () => {
  let complete!: (body: unknown) => void;
  const body = new Promise<unknown>(resolve => {complete = resolve;});
  const transport: HttpTransport = jest.fn(async () => ({
    status: 201, ok: true, json: () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  const mutable = {...submission};
  const pending = client.submitInternalCategoryOwnerReview(mutable);
  mutable.storeId = otherStore;
  mutable.expectedVersion = '4';
  mutable.decision = 'NEEDS_REVISION';
  const receipt = {review: createdReview, replayed: false};
  complete(receipt);
  await expect(pending).resolves.toEqual(receipt);
  expect(transport).toHaveBeenCalledTimes(1);
});

test('uncertain network failure never automatically resends review evidence', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.submitInternalCategoryOwnerReview(submission))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('review submission hard deadline leaves remote outcome unknown and sends once', async () => {
  const transport: HttpTransport = jest.fn(async () => new Promise<never>(() => {}));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 100,
  });
  await expect(client.submitInternalCategoryOwnerReview(submission))
    .rejects.toMatchObject({kind: 'TIMEOUT'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('exact own review receipt uses one authenticated no-store GET with no body', async () => {
  const {client, transport} = server(createdReview);
  await expect(client.getOwnInternalCategoryReviewReceipt(submission)).resolves.toEqual(createdReview);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, opts] = jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe(
    '/api/v1/internal-category-proposals/' + categoryId + '/reviews/' + requestId);
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({merchantId, storeId});
  expect(opts.method).toBe('GET');
  expect(opts.body).toBeUndefined();
  expect(opts.redirect).toBe('error');
  expect(opts.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(opts.headers['Cache-Control']).toBe('no-store');
});

test.each([['0', '1'], ['999999999999', '1000000000000']] as const)(
  'exact recovery version boundary %s', async (expectedVersion, version) => {
    const evidence = {...createdReview, version, decision: 'NEEDS_REVISION',
      recordedAt: '2026-12-08T12:00:00.123456789Z'};
    await expect(server(evidence).client.getOwnInternalCategoryReviewReceipt({
      ...submission, expectedVersion, decision: 'NEEDS_REVISION',
    })).resolves.toEqual(evidence);
  },
);

test.each([
  {...submission, merchantId: 'bad'}, {...submission, storeId: 'bad'},
  {...submission, categoryId: 'bad'}, {...submission, requestId: 'bad'},
  {...submission, requestId: requestId + '\n'},
  {...submission, expectedVersion: '01'}, {...submission, expectedVersion: '-1'},
  {...submission, expectedVersion: '1.0'}, {...submission, expectedVersion: '1\n'},
  {...submission, expectedVersion: '1000000000000'},
  {...submission, expectedVersion: 1}, {...submission, decision: 'APPROVED'},
  {...submission, accessToken: 'bad\nAuthorization: injected'},
])('malformed recovery intent never reaches the transport %#', async invalid => {
  const {client, transport} = server(createdReview);
  await expect(client.getOwnInternalCategoryReviewReceipt(
    invalid as InternalCategoryReviewSubmission,
  )).rejects.toMatchObject({kind: 'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  {...createdReview, requestId: secondId}, {...createdReview, merchantId: storeId},
  {...createdReview, storeId: otherStore}, {...createdReview, categoryId: otherCategory},
  {...createdReview, version: '1'}, {...createdReview, version: '02'},
  {...createdReview, decision: 'NEEDS_REVISION'}, {...createdReview, status: 'APPROVED'},
  {...createdReview, recordedAt: '2026-02-30T12:00:00Z'},
  {...createdReview, recordedAt: '2026-12-08T24:00:00Z'},
  {...createdReview, recordedAt: '2026-12-08'},
  {...createdReview, recordedAt: 'BAD'},
  {...createdReview, approved: true}, {...createdReview, reviewerId: secondId},
  {review: createdReview, replayed: true}, page, null,
])('nonmatching or malformed evidence cannot resolve the original intent %#', async evidence => {
  const {client, transport} = server(evidence);
  await expect(client.getOwnInternalCategoryReviewReceipt(submission))
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([[401, 'UNAUTHORIZED'], [403, 'FORBIDDEN'], [404, 'HTTP_ERROR'],
  [409, 'HTTP_ERROR'], [500, 'HTTP_ERROR'], [201, 'HTTP_ERROR']] as const)(
  'recovery HTTP %d never infers failure or resends the original mutation', async (status, kind) => {
    const {client, transport} = server(createdReview, status);
    await expect(client.getOwnInternalCategoryReviewReceipt(submission))
      .rejects.toMatchObject({kind, status});
    expect(transport).toHaveBeenCalledTimes(1);
    expect(jest.mocked(transport).mock.calls[0][1].method).toBe('GET');
  },
);

test('exact receipt check uses the original dispatched fields after caller edits', async () => {
  let complete!: (body: unknown) => void;
  const body = new Promise<unknown>(resolve => {complete = resolve;});
  const transport: HttpTransport = jest.fn(async () => ({
    status: 200, ok: true, json: () => body,
  }));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  const mutable = {...submission};
  const pending = client.getOwnInternalCategoryReviewReceipt(mutable);
  mutable.storeId = otherStore;
  mutable.expectedVersion = '4';
  mutable.decision = 'NEEDS_REVISION';
  complete(createdReview);
  await expect(pending).resolves.toEqual(createdReview);
  expect(transport).toHaveBeenCalledTimes(1);
});

test('offline recovery leaves intent unresolved without fallback', async () => {
  const transport: HttpTransport = jest.fn(async () => {throw new Error('offline');});
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 1000,
  });
  await expect(client.getOwnInternalCategoryReviewReceipt(submission))
    .rejects.toMatchObject({kind: 'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('exact receipt recovery timeout never triggers a POST or retry', async () => {
  const transport: HttpTransport = jest.fn(async () => new Promise<never>(() => {}));
  const client = createPosApiClient({
    baseUrl: 'https://pos.example.test', transport, timeoutMs: 100,
  });
  await expect(client.getOwnInternalCategoryReviewReceipt(submission))
    .rejects.toMatchObject({kind: 'TIMEOUT'});
  expect(transport).toHaveBeenCalledTimes(1);
});
