import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const scope = {
  accessToken: 'verified-token', merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
};
const entry = {caseId:'7824fb0d-f924-491d-9c75-92c546fbb936',reason:'RECEIPT_UNCERTAIN',
  status:'OPEN',openedAt:'2026-11-24T10:00:00Z'};
const body = {merchantId:scope.merchantId,storeId:scope.storeId,page:0,hasNext:false,entries:[entry]};
const api = transport => createPosApiClient({baseUrl:'https://pos.example.test',transport});
const json = value => ({ok:true,status:200,json:async()=>value});
const invalid = kind => e => e instanceof PosApiFailure && e.kind === kind;

test('review GET uses exact scope and sends no mutation or body',async()=>{
  let call;
  const result=await api(async(url,init)=>{call={url,init};return json(body);}).reconciliationReview(scope);
  assert.deepEqual(result,body);
  const url=new URL(call.url);
  assert.equal(url.pathname,'/api/v1/reconciliation/open-cases');
  assert.equal(url.searchParams.get('merchantId'),scope.merchantId);
  assert.equal(url.searchParams.get('storeId'),scope.storeId);
  assert.equal(url.searchParams.get('page'),'0');
  assert.equal(url.searchParams.get('limit'),'20');
  assert.equal(call.init.method,'GET');
  assert.equal(call.init.body,undefined);
  assert.equal(call.init.headers.Authorization,'Bearer verified-token');
});

test('foreign scope, unknown fields, paid status, repeated IDs and false continuation fail closed',async()=>{
  for(const data of [
    {...body,storeId:scope.merchantId}, {...body,merchantId:scope.storeId},
    {...body,page:1}, {...body,hasNext:true}, {...body,entries:[entry,entry]},
    {...body,entries:[{...entry,providerReference:'secret'}]},
    {...body,entries:[{...entry,status:'PAID'}]}, {...body,entries:[{...entry,reason:'fake'}]},
    {...body,entries:[{...entry,openedAt:'2026-02-30T00:00:00Z'}]},
  ]){
    await assert.rejects(api(async()=>json(data)).reconciliationReview(scope),invalid('INVALID_RESPONSE'));
  }
});

test('invalid pagination never sends network traffic; forbidden remains forbidden',async()=>{
  let calls=0;
  const client=api(async()=>{calls++;return json(body);});
  for(const input of [{...scope,page:-1},{...scope,page:1001},{...scope,limit:0},{...scope,limit:51}]){
    await assert.rejects(client.reconciliationReview(input),invalid('CONFIGURATION'));
  }
  assert.equal(calls,0);
  await assert.rejects(api(async()=>({ok:false,status:403,json:async()=>null}))
    .reconciliationReview(scope),invalid('FORBIDDEN'));
});
