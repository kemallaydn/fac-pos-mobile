import {
  createPosApiClient, type HttpTransport, type InternalPriceDraftCreate,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const productId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const draftId = '1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const input:InternalPriceDraftCreate = {
  accessToken:'MEMORY_ONLY', merchantId, storeId, productId,
  currencyCode:'TRY', minorDigits:2, unitPriceMinor:'9007199254740993',
};
const created = {
  id:draftId, merchantId, storeId, productId,
  currencyCode:'TRY', minorDigits:2,
  unitPriceMinor:'9007199254740993', version:'0', state:'DRAFT',
};
function server(value:unknown, status=201) {
  const transport:HttpTransport=jest.fn(async()=>({
    status, ok:status>=200&&status<300, json:async()=>value,
  }));
  const api=createPosApiClient({
    baseUrl:'https://pos.example.test',transport,timeoutMs:1000,
  });
  return {api,transport};
}
test('POST exact canonical amount 2^53+1 remains a string, no-store and no actor',async()=>{
  const {api,transport}=server(created);
  await expect(api.createInternalPriceDraft(input)).resolves.toEqual(created);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  expect(url).toBe('https://pos.example.test/api/v1/internal-price-drafts');
  expect(opts.method).toBe('POST');
  expect(opts.headers.Authorization).toBe('Bearer MEMORY_ONLY');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(opts.redirect).toBe('error');
  expect(JSON.parse(opts.body!)).toEqual({
    merchantId,storeId,productId,currencyCode:'TRY',
    minorDigits:2,unitPriceMinor:'9007199254740993',
  });
  expect(opts.body).not.toMatch(/stock|tax|vat|provider|actor|state|sale|quote/i);
});
test('recover draft UUID by exact product+currency scoped GET after restart',async()=>{
  const {api,transport}=server({...created,version:'3'},200);
  await expect(api.findInternalPriceDraft({accessToken:'MEMORY_ONLY',merchantId,
    storeId,productId,currencyCode:'TRY'})).resolves.toEqual({...created,version:'3'});
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  const parsed=new URL(url);
  expect(parsed.pathname).toBe('/api/v1/internal-price-drafts');
  expect(Object.fromEntries(parsed.searchParams)).toEqual({
    merchantId,storeId,productId,currencyCode:'TRY',
  });
  expect(opts.method).toBe('GET');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(opts.body).toBeUndefined();
});
test('GET by ID never mixes a foreign draft or store',async()=>{
  const {api,transport}=server(created,200);
  await expect(api.getInternalPriceDraft({
    accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
  })).resolves.toEqual(created);
  expect(transport).toHaveBeenCalledTimes(1);
  expect(new URL(jest.mocked(transport).mock.calls[0][0]).pathname)
    .toBe('/api/v1/internal-price-drafts/'+draftId);
});
test('PATCH requires exact old version and preserves huge unit amount string',async()=>{
  const result={...created,version:'4',unitPriceMinor:'9007199254740995'};
  const {api,transport}=server(result,200);
  await expect(api.reviseInternalPriceDraft({
    accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
    expectedVersion:'3',unitPriceMinor:'9007199254740995',
  })).resolves.toEqual(result);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  expect(url).toBe('https://pos.example.test/api/v1/internal-price-drafts/'+draftId);
  expect(opts.method).toBe('PATCH');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(opts.body!)).toEqual({
    merchantId,storeId,expectedVersion:'3',unitPriceMinor:'9007199254740995',
  });
});
test('largest valid long version increments exactly with no JS rounding',async()=>{
  const {api}=server({...created,version:'9223372036854775807',
    unitPriceMinor:'9223372036854775807'},200);
  await expect(api.reviseInternalPriceDraft({
    accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
    expectedVersion:'9223372036854775806',unitPriceMinor:'9223372036854775807',
  })).resolves.toMatchObject({version:'9223372036854775807'});
});
test.each(['0','-1','01','+1','1.20','1e3','900719925474099312345',
    '9223372036854775808',' 1','1 ','', 'NaN'])(
  'noncanonical or overflow amount %s never emits a network request',async unitPriceMinor=>{
    const {api,transport}=server(created);
    await expect(api.createInternalPriceDraft({...input,unitPriceMinor}))
      .rejects.toMatchObject({kind:'CONFIGURATION'});
    await expect(api.reviseInternalPriceDraft({
      accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
      expectedVersion:'0',unitPriceMinor,
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  });
test.each(['01','-1','1.0','1e2','9223372036854775808',''])(
  'invalid version %s never revises a draft',async expectedVersion=>{
    const {api,transport}=server({...created,version:'1'},200);
    await expect(api.reviseInternalPriceDraft({
      accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
      expectedVersion,unitPriceMinor:'300',
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  });
test('version LONG_MAX cannot be incremented, no blind overflows',async()=>{
  const {api,transport}=server(created,200);
  await expect(api.reviseInternalPriceDraft({
    accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
    expectedVersion:'9223372036854775807',unitPriceMinor:'500',
  })).rejects.toMatchObject({kind:'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});
test.each([
  {...input, merchantId:'WRONG'},
  {...input,storeId:'WRONG'},
  {...input,productId:'WRONG'},
  {...input,currencyCode:'try'},
  {...input,minorDigits:1.5},
  {...input,minorDigits:-1},
  {...input,minorDigits:4},
  {...input,accessToken:'bad\nInjected:true'},
])('invalid draft request scope never emits HTTP: %#',async bad=>{
  const {api,transport}=server(created);
  await expect(api.createInternalPriceDraft(bad)).rejects.toMatchObject({
    kind:'CONFIGURATION',
  });
  expect(transport).not.toHaveBeenCalled();
});
test.each([
  {label:'extra price',result:{...created,price:123}},
  {label:'extra VAT',result:{...created,vatRate:2000}},
  {label:'extra stock',result:{...created,stock:4}},
  {label:'extra external source',result:{...created,provider:'pms'}},
  {label:'foreign store',result:{...created,storeId:merchantId}},
  {label:'foreign merchant',result:{...created,merchantId:storeId}},
  {label:'foreign product',result:{...created,productId:merchantId}},
  {label:'wrong currency',result:{...created,currencyCode:'EUR'}},
  {label:'price as numeric',result:{...created,unitPriceMinor:9007199254740992}},
  {label:'version as number',result:{...created,version:0}},
  {label:'published state',result:{...created,state:'ACTIVE'}},
  {label:'wrong minor digits',result:{...created,minorDigits:3}},
  {label:'unseen draft',result:{...created,id:'INVALID'}},
  {label:'incorrect create version',result:{...created,version:'1'}},
  {label:'wrong amount receipt',result:{...created,unitPriceMinor:'4'}},
])('untrusted $label draft response fails closed',async({result})=>{
  const {api}=server(result);
  await expect(api.createInternalPriceDraft(input)).rejects.toMatchObject({
    kind:'INVALID_RESPONSE',
  });
});
test.each([[400,'HTTP_ERROR'],[401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
  [404,'HTTP_ERROR'],[409,'HTTP_ERROR'],[500,'HTTP_ERROR']] as const)(
  'HTTP %d does not accept an unapproved DRAFT as a successful write',async(status,kind)=>{
    const {api,transport}=server(created,status);
    await expect(api.createInternalPriceDraft(input)).rejects.toMatchObject({kind});
    expect(transport).toHaveBeenCalledTimes(1);
  });
test('an ambiguous PATCH result is never automatically replayed',async()=>{
  const transport:HttpTransport=jest.fn(async()=>{throw new Error('offline');});
  const api=createPosApiClient({baseUrl:'https://pos.example.test',transport});
  await expect(api.reviseInternalPriceDraft({
    accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
    expectedVersion:'0',unitPriceMinor:'500',
  })).rejects.toMatchObject({kind:'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});
test('mismatched PATCH returned version cannot override optimistic state',async()=>{
  const {api}=server({...created,version:'0',unitPriceMinor:'500'},200);
  await expect(api.reviseInternalPriceDraft({
    accessToken:'MEMORY_ONLY',merchantId,storeId,draftId,
    expectedVersion:'0',unitPriceMinor:'500',
  })).rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});
