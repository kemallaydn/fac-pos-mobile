import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const anotherStoreId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const ok = data => ({ok: true, status: 200, json: async () => data});
const response = () => ({
  userId,
  merchants: [{
    id: merchantId,
    name: 'Yetkili İşletme',
    role: 'CASHIER',
    stores: [{id: storeId, code: 'S-01', name: 'Atanmış Mağaza'}],
  }],
});
const failure = kind => err => err instanceof PosApiFailure && err.kind === kind;
const api = transport => createPosApiClient({
  baseUrl: 'https://pos.example.test',
  transport,
});

test('context uses verified-bearer read-only endpoint, not client merchant request parameters', async () => {
  let last;
  const client = api(async (url, init) => {last = {url, init}; return ok(response());});
  const result = await client.context('session-access-token');
  assert.equal(last.url, 'https://pos.example.test/api/v1/auth/context');
  assert.equal(last.init.method, 'GET');
  assert.equal(last.init.redirect, 'error');
  assert.equal(last.init.headers.Authorization, 'Bearer session-access-token');
  assert.deepEqual(result, response());
  assert.equal('terminalId' in result.merchants[0], false);
});

test('provisioned user without merchant assignments receives a valid empty selection', async () => {
  const client = api(async () => ok({userId, merchants: []}));
  assert.deepEqual(await client.context('access-token'), {userId, merchants: []});
});

test('context does not make a request with blank or injected bearer', async () => {
  let calls = 0;
  const client = api(async () => {calls++; return ok(response());});
  await assert.rejects(client.context(' '), failure('CONFIGURATION'));
  await assert.rejects(client.context('bad\ninjected'), failure('CONFIGURATION'));
  assert.equal(calls, 0);
});

test('context maps 401 and 403 without interpreting the response as user or store access', async () => {
  const client = status => api(async () => ({status, ok: false, json: async () => null}));
  await assert.rejects(client(401).context('token'), failure('UNAUTHORIZED'));
  await assert.rejects(client(403).context('token'), failure('FORBIDDEN'));
});

test('malformed and ambiguous server scope payloads fail closed', async () => {
  const variants = [
    null,
    [],
    {},
    {userId: 'not-uuid', merchants: []},
    {userId, merchants: {}},
    {...response(), token: 'should-not-be-returned'},
    {userId, merchants: [{...response().merchants[0], role: 'ADMIN'}]},
    {userId, merchants: [{...response().merchants[0], name: ''}]},
    {userId, merchants: [{...response().merchants[0], stores: [{id: storeId, code: '', name: 'Store'}]}]},
    {userId, merchants: [{...response().merchants[0], stores: [{id: 'forged', code: 'S', name: 'Store'}]}]},
    {userId, merchants: [{...response().merchants[0], stores: [{id: storeId, code: 'S', name: 'Store', terminalActive: true}]}]},
    {userId, merchants: [response().merchants[0], response().merchants[0]]},
    {userId, merchants: [{
      ...response().merchants[0],
      stores: [
        {id: storeId, code: 'S-01', name: 'One'},
        {id: storeId, code: 'S-02', name: 'Duplicate'},
      ],
    }]},
    {userId, merchants: [{...response().merchants[0], stores: [null]}]},
  ];
  for (const payload of variants) {
    await assert.rejects(api(async () => ok(payload)).context('token'),
      failure('INVALID_RESPONSE'));
  }
});

test('backend context supports multiple store IDs without inventing authorization or sale status', async () => {
  const payload = response();
  payload.merchants[0].stores.push({
    id: anotherStoreId, code: 'S-02', name: 'İkinci Mağaza',
  });
  assert.deepEqual(await api(async () => ok(payload)).context('token'), payload);
});

test('network failures never become successful merchant selection', async () => {
  await assert.rejects(
    api(async () => {throw new Error('host unreachable');}).context('token'),
    failure('NETWORK_UNAVAILABLE'),
  );
});


test('context rejects globally repeated store UUIDs and same-merchant exact code collisions',async()=>{
  const original=response();const merchant=original.merchants[0];const secondMerchantId='12345678-aaaa-4bbb-8ccc-000000000001';
  const repeatedStore={...merchant.stores[0],id:storeId.toUpperCase(),code:'OTHER'};
  for(const payload of [
    {...original,merchants:[merchant,{...merchant,id:secondMerchantId,stores:[repeatedStore]}]},
    {...original,merchants:[{...merchant,stores:[merchant.stores[0],{...merchant.stores[0],id:anotherStoreId}]}]},
  ]){
    let requests=0;
    await assert.rejects(api(async()=>{requests++;return ok(payload);}).context('token'),failure('INVALID_RESPONSE'));
    assert.equal(requests,1);
  }
});

test('context preserves exact code case and duplicate names, same codes in distinct merchants',async()=>{
  const original=response();const first=original.merchants[0];
  const payload={...original,merchants:[
    {...first,stores:[first.stores[0],{...first.stores[0],id:anotherStoreId,code:'s-01'}]},
    {...first,id:'12345678-aaaa-4bbb-8ccc-000000000001',stores:[{...first.stores[0],id:'12345678-aaaa-4bbb-8ccc-000000000002'}]},
  ]};
  assert.deepEqual(await api(async()=>ok(payload)).context('token'),payload);
});
