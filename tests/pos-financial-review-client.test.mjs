import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient,PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';
const input={accessToken:'verified-token',merchantId:'47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId:'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2'};
const row={requestId:'d05a5ddd-7aa0-44e8-9c84-e28e28c2e470',kind:'ITEM_REFUND',
  requestedAt:'2026-11-24T10:00:00.123456Z',expiresAt:'2026-11-24T10:05:00.123456Z',
  currency:'TRY',minorDigits:2,requestedAmountMinor:'9223372036854775807',lineCount:1,quantity:2};
const body={merchantId:input.merchantId,storeId:input.storeId,page:0,hasNext:false,entries:[row]};
const client=transport=>createPosApiClient({baseUrl:'https://pos.example.test',transport});
const json=value=>({ok:true,status:200,json:async()=>value});
const invalid=kind=>e=>e instanceof PosApiFailure && e.kind===kind;
test('pending GET is scoped and lossless, no mutation',async()=>{
  let call;
  const value=await client(async(url,init)=>{call={url,init};return json(body);}).financialReview(input);
  assert.deepEqual(value,body);
  const url=new URL(call.url);
  assert.equal(url.pathname,'/api/v1/financial-actions/pending');
  assert.equal(url.searchParams.get('merchantId'),input.merchantId);
  assert.equal(url.searchParams.get('storeId'),input.storeId);
  assert.equal(url.searchParams.get('limit'),'20');
  assert.equal(call.init.method,'GET');
  assert.equal(call.init.body,undefined);
  assert.equal(call.init.headers.Authorization,'Bearer verified-token');
  assert.equal(call.init.headers['Cache-Control'],'no-store');
});
test('rejects malformed, cross-scope, duplicate or inconsistent previews',async()=>{
  for(const value of [{...body,storeId:input.merchantId},{...body,page:1},{...body,hasNext:true},
    {...body,entries:[row,row]},...[
      {...row,kind:'VOID'},{...row,requestedAmountMinor:'9223372036854775808'},
      {...row,requestedAmountMinor:1},{...row,expiresAt:row.requestedAt},
      {...row,kind:'LOCAL_CANCEL'},{...row,lineCount:2,quantity:1},
      {...row,quantity:100001},{...row,canonicalAction:'hidden'}
    ].map(e=>({...body,entries:[e]}))]){
    await assert.rejects(client(async()=>json(value)).financialReview(input),invalid('INVALID_RESPONSE'));
  }
});
test('invalid page never sends and forbidden is not an empty list',async()=>{
  let calls=0;
  await assert.rejects(client(async()=>{calls++;return json(body);}).financialReview({...input,page:1001}),invalid('CONFIGURATION'));
  assert.equal(calls,0);
  await assert.rejects(client(async()=>({ok:false,status:403,json:async()=>null})).financialReview(input),invalid('FORBIDDEN'));
});
