import {
  createPosApiClient, type HttpTransport,
  type InternalUnitConversionQuery,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const originStoreId = '5642e806-7713-4f49-ad84-1d0fe41a73b5';
const id = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const id2 = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const lowerUnitId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const upperUnitId = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const otherUpper = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const input: InternalUnitConversionQuery = {
  accessToken: 'MEMORY_TOKEN', merchantId, storeId, page: 0, limit: 2,
};
const first = {id, merchantId, originStoreId, lowerUnitId, upperUnitId,
  numerator: '1000000000000', denominator: '1', status: 'PROPOSED_UNVERIFIED'};
const second = {id: id2, merchantId, originStoreId: storeId,
  lowerUnitId, upperUnitId: otherUpper,
  numerator: '2', denominator: '3', status: 'PROPOSED_UNVERIFIED'};
const page = {merchantId, storeId, page: 0, limit: 2,
  hasNext: false, candidates: [first, second]};
function server(body: unknown, status=200) {
  const transport: HttpTransport = jest.fn(async () => ({
    status, ok: status >= 200 && status < 300, json: async () => body,
  }));
  return {transport, client: createPosApiClient({
    baseUrl: 'https://pos.example.test', timeoutMs: 1000, transport,
  })};
}

test('manager manual page GET uses exact query, bearer and no-store; ratios remain strings', async () => {
  const {client,transport}=server(page);
  await expect(client.listInternalUnitConversionProposals(input)).resolves.toEqual(page);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, options]=jest.mocked(transport).mock.calls[0];
  const parsed=new URL(url);
  expect(parsed.pathname).toBe('/api/v1/internal-unit-conversion-proposals');
  expect(Object.fromEntries(parsed.searchParams)).toEqual({merchantId,storeId,
    page:'0',limit:'2'});
  expect(options.method).toBe('GET');
  expect(options.headers.Authorization).toBe('Bearer MEMORY_TOKEN');
  expect(options.headers['Cache-Control']).toBe('no-store');
  expect(options.redirect).toBe('error');
  expect(options.body).toBeUndefined();
  expect(typeof page.candidates[0].numerator).toBe('string');
  expect(page.candidates[0].originStoreId).not.toBe(storeId);
});

test('one candidate GET binds exact requested id and never uses POST', async () => {
  const {client,transport}=server(first);
  await expect(client.getInternalUnitConversionProposal({
    accessToken:input.accessToken,merchantId,storeId,id,
  })).resolves.toEqual(first);
  const [url,options]=jest.mocked(transport).mock.calls[0];
  expect(new URL(url).pathname).toBe('/api/v1/internal-unit-conversion-proposals/'+id);
  expect(Object.fromEntries(new URL(url).searchParams)).toEqual({merchantId,storeId});
  expect(options.method).toBe('GET');
  expect(options.body).toBeUndefined();
});

test('empty page stays empty and uses requested default 20',async()=>{
  const empty={merchantId,storeId,page:0,limit:20,hasNext:false,candidates:[]};
  await expect(server(empty).client.listInternalUnitConversionProposals({
    accessToken:input.accessToken,merchantId,storeId,
  })).resolves.toEqual(empty);
});

test.each([
  {...input, merchantId:'wrong'}, {...input,storeId:'wrong'},
  {...input,page:-1}, {...input,page:1001}, {...input,page:0.5},
  {...input,limit:0}, {...input,limit:51},
  {...input,accessToken:'abc\nInjected: x'},
])('invalid page credentials rejected before HTTP: %#',async query=>{
  const {client,transport}=server(page);
  await expect(client.listInternalUnitConversionProposals(query))
    .rejects.toMatchObject({kind:'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([
  ['wrong merchant',{...page,merchantId:storeId}],
  ['wrong store',{...page,storeId:merchantId}],
  ['wrong page',{...page,page:1}],
  ['wrong limit',{...page,limit:3}],
  ['oversized list',{...page,candidates:[first,second,first]}],
  ['false hasNext',{...page,hasNext:true,candidates:[first]}],
  ['duplicate id',{...page,candidates:[first,{...second,id}]}],
  ['duplicate pair',{...page,candidates:[first,{...second,upperUnitId}]}],
  ['other tenant row',{...page,candidates:[{...first,merchantId:storeId},second]}],
  ['bad origin store',{...page,candidates:[{...first,originStoreId:'wrong'},second]}],
  ['invalid unit',{...page,candidates:[{...first,lowerUnitId:'bad'},second]}],
  ['reversed pair',{...page,candidates:[{...first,lowerUnitId:upperUnitId,upperUnitId:lowerUnitId},second]}],
  ['APPROVED',{...page,candidates:[{...first,status:'APPROVED'},second]}],
  ['number numerator',{...page,candidates:[{...first,numerator:1000},second]}],
  ['decimal numerator',{...page,candidates:[{...first,numerator:'1.0'},second]}],
  ['leading zero numerator',{...page,candidates:[{...first,numerator:'0001'},second]}],
  ['beyond 1e12',{...page,candidates:[{...first,numerator:'1000000000001'},second]}],
  ['zero numerator',{...page,candidates:[{...first,numerator:'0'},second]}],
  ['unreduced',{...page,candidates:[{...first,numerator:'2',denominator:'4'},second]}],
  ['server-approved field',{...page,candidates:[{...first,approved:true},second]}],
  ['invented sellable stock',{...page,stockBalance:19}],
  ['price',{...page,priceMinor:'100'}],
  ['empty',null],
])('invalid %s result cannot become usable conversion',async(_name,body)=>{
  await expect(server(body).client.listInternalUnitConversionProposals(input))
    .rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test.each([
  ['wrong id',{...first,id:id2}],
  ['foreign merchant',{...first,merchantId:storeId}],
  ['APPROVED',{...first,status:'APPROVED'}],
  ['bad ratio',{...first,numerator:'2',denominator:'4'}],
  ['price injection',{...first,price:100}],
])('individual %s rejected',async(_name,body)=>{
  await expect(server(body).client.getInternalUnitConversionProposal({
    accessToken:input.accessToken,merchantId,storeId,id,
  })).rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test.each([
  [401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
  [404,'HTTP_ERROR'],[500,'HTTP_ERROR'],
] as const)('HTTP %s is denied without authorized conversion (%s)',async(status,kind)=>{
  const {client,transport}=server(page,status);
  await expect(client.listInternalUnitConversionProposals(input))
    .rejects.toMatchObject({kind});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('offline does not retry or create inferred unit authority',async()=>{
  const transport:HttpTransport=jest.fn(async()=>{throw Error('offline');});
  const client=createPosApiClient({baseUrl:'https://pos.example.test',
    transport,timeoutMs:1000});
  await expect(client.listInternalUnitConversionProposals(input))
    .rejects.toMatchObject({kind:'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
