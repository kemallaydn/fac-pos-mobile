import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const scope = {
  accessToken: 'verified-bearer-token',
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  terminalId: '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
};
const draftId = '7824fb0d-f924-491d-9c75-92c546fbb936';
const entry = {draftId,version:2,itemCount:1,status:'UNPRICED',updatedAt:'2026-11-21T12:00:00Z'};
const json = value => ({ok:true,status:200,json:async()=>value});
const api = transport => createPosApiClient({baseUrl:'https://pos.example.test',transport});
const invalid = kind => error => error instanceof PosApiFailure && error.kind===kind;

test('GET own draft history sends verified bearer and exact same-terminal scope only', async () => {
  let call;
  const client = api(async (url,init) => {call={url,init};return json({drafts:[entry]});});
  const result = await client.ownIdentityDraftHistory({...scope,limit:10});
  assert.deepEqual(result,{drafts:[entry]});
  const url = new URL(call.url);
  assert.equal(url.pathname,'/api/v1/identity-drafts');
  assert.equal(url.searchParams.get('merchantId'),scope.merchantId);
  assert.equal(url.searchParams.get('storeId'),scope.storeId);
  assert.equal(url.searchParams.get('terminalId'),scope.terminalId);
  assert.equal(url.searchParams.get('limit'),'10');
  assert.equal(url.searchParams.size,4);
  assert.equal(call.init.method,'GET');
  assert.equal(call.init.headers.Authorization,'Bearer verified-bearer-token');
  assert.equal(call.init.body,undefined);
  assert.equal(call.init.redirect,'error');
});

test('authorized empty history is empty; does not invent draft IDs or products', async () => {
  assert.deepEqual(await api(async()=>json({drafts:[]})).ownIdentityDraftHistory(scope),
    {drafts:[]});
});

test('rejects extra money fields, duplicate IDs, malformed versions and oversized history', async () => {
  const malformed=[
    null,{}, {drafts:null},
    {drafts:[],price:0},
    {drafts:[{...entry,total:0}]},
    {drafts:[{...entry,status:'PAID'}]},
    {drafts:[{...entry,items:[{price:100}]}]},
    {drafts:[{...entry,draftId:'fake'}]},
    {drafts:[{...entry,version:0}]},
    {drafts:[{...entry,itemCount:81}]},
    {drafts:[{...entry,itemCount:0}]},
    {drafts:[{...entry,updatedAt:'not a date'}]},
    {drafts:[entry,entry]},
    {drafts:Array.from({length:21},()=>entry)},
  ];
  for(const body of malformed){
    await assert.rejects(api(async()=>json(body)).ownIdentityDraftHistory({...scope,limit:20}),
      invalid('INVALID_RESPONSE'));
  }
});

test('out of range limit or invalid bearer/scope fail before network', async()=>{
  let calls=0;
  const client=api(async()=>{calls++;return json({drafts:[]});});
  const attempts=[
    {...scope,limit:0}, {...scope,limit:21}, {...scope,limit:1.5},
    {...scope,merchantId:'invalid'}, {...scope,terminalId:'invalid'},
    {...scope,accessToken:'evil\nnewheader'},
  ];
  for(const input of attempts){
    await assert.rejects(client.ownIdentityDraftHistory(input),invalid('CONFIGURATION'));
  }
  assert.equal(calls,0);
});

test('stale/unauthorized session, revoked terminal and offline never return saved history',async()=>{
  for(const status of [401,403,503]){
    await assert.rejects(
      api(async()=>({ok:false,status,json:async()=>null})).ownIdentityDraftHistory(scope),
      e=>e instanceof PosApiFailure&&e.status===status);
  }
  await assert.rejects(api(async()=>{throw new Error('offline')})
    .ownIdentityDraftHistory(scope), invalid('NETWORK_UNAVAILABLE'));
});

test('older draft history sends the exact paired cursor and rejects a legacy repeated page', async () => {
  const olderId = '00000000-0000-0000-0000-000000000001';
  const older = {...entry, draftId: olderId};
  let call;
  const cursor = {beforeUpdatedAt: entry.updatedAt, beforeDraftId: entry.draftId};
  const client = api(async (url,init) => {call={url,init};return json({drafts:[older]});});
  assert.deepEqual(await client.ownIdentityDraftHistory({...scope,...cursor}), {drafts:[older]});
  const params = new URL(call.url).searchParams;
  assert.equal(params.get('beforeUpdatedAt'),entry.updatedAt);
  assert.equal(params.get('beforeDraftId'),entry.draftId);
  assert.equal(params.size,6);
  await assert.rejects(api(async()=>json({drafts:[entry]}))
    .ownIdentityDraftHistory({...scope,...cursor}),invalid('INVALID_RESPONSE'));
  await assert.rejects(api(async()=>json({drafts:[{...older,updatedAt:'2026-11-22T00:00:00Z'}]}))
    .ownIdentityDraftHistory({...scope,...cursor}),invalid('INVALID_RESPONSE'));
});

test('cursor comparisons preserve microseconds and descending UUID ties',async()=>{
  const after = {...entry,updatedAt:'2026-11-21T12:00:00.123456Z'};
  const earlier = {...entry,draftId:'ffffffff-ffff-ffff-ffff-ffffffffffff',
    updatedAt:'2026-11-21T12:00:00.123455Z'};
  const tied = {...entry,draftId:'00000000-0000-0000-0000-000000000001',updatedAt:earlier.updatedAt};
  const cursor={beforeUpdatedAt:after.updatedAt,beforeDraftId:after.draftId};
  assert.deepEqual(await api(async()=>json({drafts:[earlier,tied]}))
    .ownIdentityDraftHistory({...scope,...cursor}),{drafts:[earlier,tied]});
  await assert.rejects(api(async()=>json({drafts:[tied,earlier]}))
    .ownIdentityDraftHistory({...scope,...cursor}),invalid('INVALID_RESPONSE'));
});

test('partial, malformed or overprecise cursor is denied before transport',async()=>{
  let calls=0;
  const client=api(async()=>{calls++;return json({drafts:[]});});
  for(const cursor of [
    {beforeDraftId:entry.draftId},
    {beforeUpdatedAt:entry.updatedAt},
    {beforeDraftId:'invalid',beforeUpdatedAt:entry.updatedAt},
    {beforeDraftId:entry.draftId,beforeUpdatedAt:'2026-02-30T00:00:00Z'},
    {beforeDraftId:entry.draftId,beforeUpdatedAt:'2026-11-21T12:00:00.123456789Z'},
  ]){
    await assert.rejects(client.ownIdentityDraftHistory({...scope,...cursor}),invalid('CONFIGURATION'));
  }
  assert.equal(calls,0);
});
