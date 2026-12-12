import {
  createPosApiClient, type HttpTransport,
  type InternalProductAdminQuery, type InternalProductAdminDetail,
} from '../src/infrastructure/http/PosApiClient';

const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const productId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const query: InternalProductAdminQuery = {
  accessToken:'ACTIVE_ADMIN_MEMORY_ONLY', merchantId, storeId, productId,
};
const original: InternalProductAdminDetail = {
  id:productId, merchantId, sku:'SKU-123', description:'Elma',
  active:true, version:2,
};
const changed: InternalProductAdminDetail = {
  ...original, description:'Kırmızı Elma', version:3,
};
const archived: InternalProductAdminDetail = {...original, active:false, version:3};
function server(value:unknown, status=200) {
  const transport:HttpTransport = jest.fn(async()=>({
    status, ok:status>=200 && status<300, json:async()=>value,
  }));
  const client = createPosApiClient({
    baseUrl:'https://pos.example.test', transport, timeoutMs:1000,
  });
  return {transport,client};
}
const href = (path:string)=>'https://pos.example.test'+path;

test('verified detail is one exact scoped GET, never a price/stock response', async()=>{
  const {client,transport}=server(original);
  await expect(client.getInternalProductAdmin(query)).resolves.toEqual(original);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  const parsed=new URL(url);
  expect(parsed.pathname).toBe('/api/v1/internal-catalog/products/'+productId);
  expect(Object.fromEntries(parsed.searchParams)).toEqual({merchantId,storeId});
  expect(opts.method).toBe('GET');
  expect(opts.headers.Authorization).toBe('Bearer ACTIVE_ADMIN_MEMORY_ONLY');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(opts.body).toBeUndefined();
});

test('rename is one PATCH with exact unpriced body, version match and no store', async()=>{
  const {client,transport}=server(changed);
  await expect(client.renameInternalProduct({
    ...query,expectedVersion:2,description:'Kırmızı Elma',
  })).resolves.toEqual(changed);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  expect(url).toBe(href('/api/v1/internal-catalog/products/'+productId));
  expect(opts.method).toBe('PATCH');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(opts.headers.Authorization).toBe('Bearer ACTIVE_ADMIN_MEMORY_ONLY');
  expect(JSON.parse(opts.body!)).toEqual({
    merchantId,storeId,expectedVersion:2,description:'Kırmızı Elma',
  });
  expect(opts.body).not.toMatch(/price|stock|sku|barcode|provider|actor/i);
});

test('disable is one explicit POST, retains old identity and never adds financial fields', async()=>{
  const {client,transport}=server(archived);
  await expect(client.disableInternalProduct({...query,expectedVersion:2}))
    .resolves.toEqual(archived);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  expect(url).toBe(href('/api/v1/internal-catalog/products/'+productId+'/disable'));
  expect(opts.method).toBe('POST');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(JSON.parse(opts.body!)).toEqual({merchantId,storeId,expectedVersion:2});
});

test.each([
  {...query, merchantId:'WRONG'},
  {...query, storeId:'WRONG'},
  {...query, productId:'WRONG'},
  {...query, accessToken:'bad\nHeader: forged'},
])('invalid scope never reaches HTTP: %#',async input=>{
  const {client,transport}=server(original);
  await expect(client.getInternalProductAdmin(input)).rejects
    .toMatchObject({kind:'CONFIGURATION'});
  expect(transport).not.toHaveBeenCalled();
});

test.each([-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+2])(
  'invalid mutation version %s never writes',async expectedVersion=>{
    const {client,transport}=server(changed);
    await expect(client.renameInternalProduct({
      ...query,expectedVersion,description:'Kırmızı Elma',
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    await expect(client.disableInternalProduct({
      ...query,expectedVersion,
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  },
);

test.each(['', ' Elma', 'Elma ', 'Elma\nİkinci', 'a'.repeat(201),
  'El\ud800ma', 'El\udc00ma', 'El\u009fma', '\udc00\ud800'])(
  'invalid new product name is never submitted: %#',async description=>{
    const {client,transport}=server(changed);
    await expect(client.renameInternalProduct({
      ...query,expectedVersion:2,description,
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  },
);

test.each([
  {label:'foreign merchant',body:{...original,merchantId:storeId}},
  {label:'other product',body:{...original,id:merchantId}},
  {label:'unknown price',body:{...original,price:100}},
  {label:'unknown stock',body:{...original,stock:3}},
  {label:'unknown barcode',body:{...original,barcode:'0000001'}},
  {label:'missing version',body:{id:productId,merchantId,sku:'SKU-123',description:'Elma',active:true}},
  {label:'fraction version',body:{...original,version:1.5}},
  {label:'numeric SKU',body:{...original,sku:123}},
  {label:'isolated surrogate',body:{...original,description:'El\ud800ma'}},
  {label:'C1 control',body:{...original,description:'El\u0080ma'}},
  {label:'hidden disabled',body:{...original,active:false}},
])('malformed detail $label cannot become mutation authority',async({body})=>{
  const {client}=server(body);
  await expect(client.getInternalProductAdmin(query)).rejects.toMatchObject({
    kind:'INVALID_RESPONSE',
  });
});

test.each([
  {label:'bad version increment',body:{...changed,version:2}},
  {label:'wrong edited description',body:{...changed,description:'DIFFERENT'}},
  {label:'inactive after edit',body:{...changed,active:false}},
  {label:'extra money field',body:{...changed,tax:18}},
])('invalid rename result $label never counts as success',async({body})=>{
  const {client}=server(body);
  await expect(client.renameInternalProduct({
    ...query,expectedVersion:2,description:'Kırmızı Elma',
  })).rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test.each([
  {label:'still active',body:{...archived,active:true}},
  {label:'unchanged version',body:{...archived,version:2}},
  {label:'extra stock',body:{...archived,stock:7}},
])('invalid disable result $label never counts as success',async({body})=>{
  const {client}=server(body);
  await expect(client.disableInternalProduct({...query,expectedVersion:2}))
    .rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test.each([
  [400,'HTTP_ERROR'],[401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
  [404,'HTTP_ERROR'],[409,'HTTP_ERROR'],[200,'INVALID_RESPONSE'],
] as const)('HTTP %d never authorizes an incorrect operation',async(status,kind)=>{
  const {client,transport}=server(status===200?{error:'wrong'}:changed,status);
  await expect(client.renameInternalProduct({
    ...query,expectedVersion:2,description:'Kırmızı Elma',
  })).rejects.toMatchObject({kind,status:status===200?undefined:status});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('a dropped PATCH never silently retries and cannot fabricate a stale version',async()=>{
  const transport:HttpTransport=jest.fn(async()=>{throw new Error('offline');});
  const client=createPosApiClient({baseUrl:'https://pos.example.test',transport});
  await expect(client.renameInternalProduct({
    ...query,expectedVersion:2,description:'Kırmızı Elma',
  })).rejects.toMatchObject({kind:'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('read detail rejects a successful status with wrong structure',async()=>{
  const {client}=server({version:2},200);
  await expect(client.getInternalProductAdmin(query)).rejects
    .toMatchObject({kind:'INVALID_RESPONSE'});
});

test('extra barcode POST preserves leading zeros and returns exact incremented version', async()=>{
  const {client,transport}=server({...original,version:3});
  await expect(client.addInternalProductBarcode({
    ...query,expectedVersion:2,barcode:'0000012345678',
  })).resolves.toEqual({...original,version:3});
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,opts]=jest.mocked(transport).mock.calls[0];
  expect(url).toBe(href('/api/v1/internal-catalog/products/'+productId+'/barcodes'));
  expect(opts.method).toBe('POST');
  expect(opts.headers['Cache-Control']).toBe('no-store');
  expect(opts.headers.Authorization).toBe('Bearer ACTIVE_ADMIN_MEMORY_ONLY');
  expect(JSON.parse(opts.body!)).toEqual({
    merchantId,storeId,expectedVersion:2,barcode:'0000012345678',
  });
  expect(opts.body).not.toMatch(/price|stock|tax|sku|actor|provider|payment/i);
});

test.each(['',' leading','a b','invalid\\n', '0'.repeat(65)])(
  'invalid new barcode %s is denied before HTTP',async barcode=>{
    const {client,transport}=server(original);
    await expect(client.addInternalProductBarcode({
      ...query,expectedVersion:2,barcode,
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  },
);

test.each([-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER])(
  'invalid alias expectedVersion %s is not sent',async expectedVersion=>{
    const {client,transport}=server(original);
    await expect(client.addInternalProductBarcode({
      ...query,expectedVersion,barcode:'000123',
    })).rejects.toMatchObject({kind:'CONFIGURATION'});
    expect(transport).not.toHaveBeenCalled();
  },
);

test.each([
  {...original,version:2},
  {...original,version:4},
  {...original,active:false,version:3},
  {...original,version:3,stock:5},
  {...original,version:3,merchantId:storeId},
])('unverified extra barcode response is always rejected: %#',async result=>{
  const {client}=server(result);
  await expect(client.addInternalProductBarcode({
    ...query,expectedVersion:2,barcode:'000123',
  })).rejects.toMatchObject({kind:'INVALID_RESPONSE'});
});

test('failed extra barcode POST is never automatically repeated',async()=>{
  const transport:HttpTransport=jest.fn(async()=>{throw new Error('offline');});
  const client=createPosApiClient({baseUrl:'https://pos.example.test',transport});
  await expect(client.addInternalProductBarcode({
    ...query,expectedVersion:2,barcode:'000123',
  })).rejects.toMatchObject({kind:'NETWORK_UNAVAILABLE'});
  expect(transport).toHaveBeenCalledTimes(1);
});

test('rename preserves exact Turkish and supplementary label', async () => {
  const description = 'İçecek 🍎';
  const {client, transport} = server({...changed, description});
  await expect(client.renameInternalProduct({...query, expectedVersion: 2, description}))
    .resolves.toEqual({...changed, description});
  expect(JSON.parse(jest.mocked(transport).mock.calls[0][1].body!).description)
    .toBe(description);
});
