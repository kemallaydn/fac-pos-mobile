import {
  createPosApiClient, type HttpTransport, type InternalCategoryReviewQuery,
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
