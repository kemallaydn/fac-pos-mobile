import {
  createPosApiClient, type HttpTransport,
  type InternalProductCategoryProposalHistoryQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId='934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId='cc4b5231-5f62-44ea-903d-d1467adf5d35';
const otherStore='5642e806-7713-4f49-ad84-1d0fe41a73b5';
const productId='a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const otherProductId='d17b706f-9725-4ce6-a8a4-2549cf1200ce';
const categoryId='0b1a58e2-af24-49ef-b802-aa35ece0301e';
const categoryId2='1965a3c3-976b-4bb8-9393-55a277945841';
const id='6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const id2='1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input:InternalProductCategoryProposalHistoryQuery={
  accessToken:'MEMORY_TOKEN',merchantId,storeId,productId,page:0,limit:2,
};
const first={id,merchantId,originStoreId:otherStore,productId,
  categoryId,status:'PROPOSED_UNVERIFIED'};
const second={id:id2,merchantId,originStoreId:storeId,productId,
  categoryId:categoryId2,status:'PROPOSED_UNVERIFIED'};
const page={merchantId,storeId,productId,page:0,limit:2,
  hasNext:false,assignments:[first,second]};
function server(body:unknown,status=200) {
  const transport:HttpTransport=jest.fn(async()=>({
    status,ok:status>=200&&status<300,json:async()=>body,
  }));
  const client=createPosApiClient({baseUrl:'https://pos.example.test',
    transport,timeoutMs:1000});
  return {transport,client};
}

test('explicit paged GET scopes historical assignment to exact requested product',async()=>{
  const {client,transport}=server(page);
  await expect(client.listInternalProductCategoryProposalHistory(input))
    .resolves.toEqual(page);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,init]=jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-category-proposals/products/'+productId);
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
    merchantId,storeId,page:'0',limit:'2',
  });
  expect(init.method).toBe('GET');
  expect(init.body).toBeUndefined();
  expect(init.redirect).toBe('error');
  expect(init.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(init.headers['Cache-Control']).toBe('no-store');
  expect(page.assignments[0].originStoreId).not.toBe(storeId);
  expect(JSON.stringify(page)).not.toMatch(/priceMinor|approvedAt|stockBalance/);
});

test('default page 0/limit 20 and empty result do not fabricate sale categories',async()=>{
  const empty={merchantId,storeId,productId,page:0,limit:20,
    hasNext:false,assignments:[]};
  const {client,transport}=server(empty);
  await expect(client.listInternalProductCategoryProposalHistory({
    accessToken:input.accessToken,merchantId,storeId,productId,
  })).resolves.toEqual(empty);
  expect(jest.mocked(transport).mock.calls[0][0]).toContain('limit=20');
});

test.each([
  {...input,merchantId:'BAD'}, {...input,storeId:'BAD'},
  {...input,productId:'BAD'}, {...input,page:-1},
  {...input,page:1001}, {...input,page:0.4},
  {...input,limit:0}, {...input,limit:51},
  {...input,limit:NaN}, {...input,accessToken:'INJECTED\nfoo'},
])('invalid read scope cannot issue GET: %#',async bad=>{
  const {client,transport}=server(page);
  await expect(client.listInternalProductCategoryProposalHistory(bad))
    .rejects.toMatchObject({kind:'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['cross merchant page',{...page,merchantId:storeId}],
  ['cross store page',{...page,storeId:otherStore}],
  ['wrong product page',{...page,productId:otherProductId}],
  ['wrong page',{...page,page:1}],
  ['wrong limit',{...page,limit:3}],
  ['hasNext with short page',{...page,hasNext:true,assignments:[first]}],
  ['too many',{...page,assignments:[first,second,first]}],
  ['duplicate assignment id',{...page,assignments:[first,{...second,id}]}],
  ['duplicate category id',{...page,assignments:[first,{...second,categoryId}]}],
  ['foreign row merchant',{...page,assignments:[{...first,merchantId:storeId},second]}],
  ['foreign row product',{...page,assignments:[{...first,productId:otherProductId},second]}],
  ['invalid origin store',{...page,assignments:[{...first,originStoreId:'BAD'},second]}],
  ['invalid category',{...page,assignments:[{...first,categoryId:'BAD'},second]}],
  ['approved status',{...page,assignments:[{...first,status:'APPROVED'},second]}],
  ['approved flag',{...page,assignments:[{...first,approved:true},second]}],
  ['retail category field',{...page,retailCategory:true}],
  ['price injection',{...page,priceMinor:'42'}],
  ['stock injection',{...page,stockBalance:22}],
  ['missing rows',{...page,assignments:undefined}],
  ['null response',null],
] as const)('rejects %s instead of showing authoritative category',async(_n,body)=>{
  await expect(server(body).client.listInternalProductCategoryProposalHistory(input))
    .rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test.each([[401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
  [404,'HTTP_ERROR'],[500,'HTTP_ERROR']] as const)(
  'HTTP %d denied (%s) with no retries',async(status,kind)=>{
    const {client,transport}=server(page,status);
    await expect(client.listInternalProductCategoryProposalHistory(input))
      .rejects.toMatchObject({kind});
    expect(transport).toHaveBeenCalledTimes(1);
  });

test('offline read produces NETWORK_UNAVAILABLE without hidden retry',async()=>{
  const transport:HttpTransport=jest.fn(async()=>{throw Error('offline');});
  const client=createPosApiClient({baseUrl:'https://pos.example.test',
    transport,timeoutMs:1000});
  await expect(client.listInternalProductCategoryProposalHistory(input))
    .rejects.toMatchObject({kind:'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
