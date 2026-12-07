import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient,PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

// Synthetic transport only; backend #251 must merge before mobile main merge.
const merchantId='934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId='cc4b5231-5f62-44ea-903d-d1467adf5d35';
const id='6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const lowerUnitId='0b1a58e2-af24-49ef-b802-aa35ece0301e';
const upperUnitId='6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const item={id,merchantId,originStoreId:storeId,lowerUnitId,upperUnitId,
  numerator:'1000000000000',denominator:'1',status:'PROPOSED_UNVERIFIED'};
const input={accessToken:'TOKEN',merchantId,storeId,page:0,limit:1};
const response={merchantId,storeId,page:0,limit:1,hasNext:false,candidates:[item]};
const validResponse=(value,status=200)=>({status,ok:status>=200&&status<300,json:async()=>value});
const make=transport=>createPosApiClient({baseUrl:'https://pos.example.test',timeoutMs:1000,transport});
const rejected=kind=>error=>error instanceof PosApiFailure&&error.kind===kind;

test('manual, exact bearer no-store GET, canonical decimal-string ratio',async()=>{
  const calls=[];
  const client=make(async(url,options)=>{
    calls.push({url,options});return validResponse(response);
  });
  assert.deepEqual(await client.listInternalUnitConversionProposals(input),response);
  assert.equal(calls.length,1);
  const {url,options}=calls[0],uri=new URL(url);
  assert.equal(uri.pathname,'/api/v1/internal-unit-conversion-proposals');
  assert.deepEqual(Object.fromEntries(uri.searchParams),{merchantId,storeId,
    page:'0',limit:'1'});
  assert.equal(options.method,'GET');
  assert.equal(options.headers.Authorization,'Bearer TOKEN');
  assert.equal(options.headers['Cache-Control'],'no-store');
  assert.equal('body' in options,false);
  assert.equal(typeof response.candidates[0].numerator,'string');
});

test('specific candidate GET verifies exact requested UUID and scope',async()=>{
  const requests=[];
  const api=make(async(url,options)=>{
    requests.push({url,options});return validResponse(item);
  });
  assert.deepEqual(await api.getInternalUnitConversionProposal({
    accessToken:'TOKEN',merchantId,storeId,id,
  }),item);
  assert.equal(new URL(requests[0].url).pathname,
    '/api/v1/internal-unit-conversion-proposals/'+id);
  assert.equal(requests[0].options.method,'GET');
});

test('invalid tenant, unapproved status, injected financial fields and ratios fail closed',async()=>{
  const invalid=[{...response,merchantId:storeId},
    {...response,candidates:[{...item,status:'APPROVED'}]},
    {...response,candidates:[{...item,unitPriceMinor:'0'}]},
    {...response,candidates:[{...item,numerator:'1000000000001'}]},
    {...response,candidates:[{...item,numerator:'2',denominator:'4'}]},
    {...response,stockBalance:13},null];
  for(const body of invalid)await assert.rejects(
    make(async()=>validResponse(body)).listInternalUnitConversionProposals(input),
    rejected('INVALID_RESPONSE'));
  let called=0;
  const api=make(async()=>{called++;return validResponse(response)});
  for(const invalidQuery of [{...input,merchantId:'bad'},
    {...input,limit:0},{...input,page:1001},
    {...input,accessToken:'broken\nHeader: injected'}])
    await assert.rejects(api.listInternalUnitConversionProposals(invalidQuery),
      rejected('CONFIGURATION'));
  assert.equal(called,0);
});

test('HTTP denial and network failure do not retry',async()=>{
  for(const [status,kind] of [[401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
    [404,'HTTP_ERROR'],[503,'HTTP_ERROR']]){
    let requests=0;
    await assert.rejects(make(async()=>{requests++;return validResponse(response,status)})
      .listInternalUnitConversionProposals(input),rejected(kind));
    assert.equal(requests,1);
  }
  let requests=0;
  await assert.rejects(make(async()=>{requests++;throw Error('offline')})
    .listInternalUnitConversionProposals(input),rejected('NETWORK_UNAVAILABLE'));
  assert.equal(requests,1);
});
