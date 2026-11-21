import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const scope = {
  accessToken: 'verified-token',
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  terminalId: '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
};
const draftId = '7824fb0d-f924-491d-9c75-92c546fbb936';
const item = {barcode: '0869000000001', stockCode: 'SKU-1', description: 'Ürün', quantity: 2};
const snapshot = {
  draftId, merchantId: scope.merchantId, storeId: scope.storeId,
  terminalId: scope.terminalId, version: 1, status: 'UNPRICED',
  items: [item], updatedAt: '2026-11-21T12:00:00Z',
};
const response = data => ({ok: true, status: 200, json: async () => data});
const api = transport => createPosApiClient({baseUrl: 'https://pos.example.test', transport});
const kind = value => error => error instanceof PosApiFailure && error.kind === value;

test('server-issued draft ID is accepted, only identity lines are transmitted', async () => {
  let actual;
  const client = api(async (url, init) => {
    actual = {url, init};
    return response(snapshot);
  });
  const result = await client.saveIdentityDraft({...scope, lines: [item]});
  assert.deepEqual(result, snapshot);
  const url = new URL(actual.url);
  assert.equal(url.pathname, '/api/v1/identity-drafts');
  assert.equal(actual.init.method, 'POST');
  assert.equal(actual.init.headers.Authorization, 'Bearer verified-token');
  assert.equal(actual.init.headers['Content-Type'], 'application/json');
  assert.equal(actual.init.redirect, 'error');
  const body = JSON.parse(actual.init.body);
  assert.deepEqual(body, {...{
    merchantId: scope.merchantId, storeId: scope.storeId,
    terminalId: scope.terminalId}, items: [item]});
  assert.equal(body.draftId, undefined);
  assert.equal(body.expectedVersion, undefined);
  assert.equal(JSON.stringify(body).includes('price'), false);
});

test('versioned update sends PUT CAS and accepts only exact next version', async () => {
  let request;
  const client = api(async (url, init) => {
    request = {url, init};
    return response({...snapshot, version: 3});
  });
  const updated = await client.saveIdentityDraft({
    ...scope, draftId, expectedVersion: 2, lines: [item],
  });
  assert.equal(updated.version, 3);
  assert.equal(request.init.method, 'PUT');
  assert.equal(new URL(request.url).pathname, '/api/v1/identity-drafts/' + draftId);
  assert.deepEqual(JSON.parse(request.init.body), {
    draftId, merchantId: scope.merchantId, storeId: scope.storeId,
    terminalId: scope.terminalId, expectedVersion: 2, items: [item],
  });
  await assert.rejects(
    api(async () => response({...snapshot, version: 99})).saveIdentityDraft({
      ...scope, draftId, expectedVersion: 2, lines: [item],
    }), kind('INVALID_RESPONSE'));
});

test('recent and by-id recovery require exact scope and never claim price', async () => {
  let url, init;
  const client = api(async (u, i) => {url = new URL(u); init = i; return response(snapshot);});
  const last = await client.recentIdentityDraft(scope);
  assert.deepEqual(last, snapshot);
  assert.equal(url.pathname, '/api/v1/identity-drafts/recent');
  assert.equal(init.method, 'GET');
  for (const name of ['merchantId','storeId','terminalId']) {
    assert.equal(url.searchParams.get(name), scope[name]);
  }
  assert.equal(url.searchParams.size, 3);
  assert.deepEqual(await client.getIdentityDraft({...scope, draftId}), snapshot);
  assert.equal(url.pathname, '/api/v1/identity-drafts/' + draftId);
});

test('never accept forged price, tax, amount, another tenant or invalid quantity', async () => {
  const malformed = [
    {...snapshot, total: 0},
    {...snapshot, status: 'PAID'},
    {...snapshot, items: [{...item, price: 0}]},
    {...snapshot, items: [{...item, tax: 20}]},
    {...snapshot, items: [{...item, quantity: 0}]},
    {...snapshot, items: [{...item, quantity: 1000}]},
    {...snapshot, items: [{...item, quantity: 0.5}]},
    {...snapshot, items: [item,item]},
    {...snapshot, items: []},
    {...snapshot, merchantId: 'a8db28d9-ae9c-43b1-a579-46c7dd144d36'},
    {...snapshot, terminalId: 'a8db28d9-ae9c-43b1-a579-46c7dd144d36'},
    {...snapshot, updatedAt: 'broken'},
    {...snapshot, version: -1},
  ];
  for (const value of malformed) {
    await assert.rejects(api(async () => response(value)).recentIdentityDraft(scope),
      kind('INVALID_RESPONSE'));
  }
});

test('invalid payloads never contact backend, including unexpected monetary fields', async () => {
  let calls = 0;
  const client = api(async () => {calls++; return response(snapshot);});
  for (const input of [
    {...scope, lines: []},
    {...scope, lines: [item, item]},
    {...scope, lines: [{...item, price: 10}]},
    {...scope, lines: [{...item, quantity: 1000}]},
    {...scope, lines: [item], expectedVersion: 1},
    {...scope, lines: [item], draftId: 'not-uuid'},
    {...scope, lines: [item], draftId, expectedVersion: 0},
    {...scope, lines: [item], merchantId: 'not-uuid'},
    {...scope, lines: [item], accessToken: 'bad\nheader'},
  ]) {
    await assert.rejects(client.saveIdentityDraft(input), kind('CONFIGURATION'));
  }
  assert.equal(calls, 0);
});

test('401, 403, 409 conflict and network uncertainty are never saved successes', async () => {
  for (const status of [401,403,409,503]) {
    const client = api(async () => ({
      ok: false, status, json: async () => ({total: 123}),
    }));
    await assert.rejects(client.saveIdentityDraft({...scope, lines:[item]}),
      e => e instanceof PosApiFailure && e.status === status);
  }
  await assert.rejects(api(async () => {
    throw new Error('socket failed');
  }).saveIdentityDraft({...scope,lines:[item]}), kind('NETWORK_UNAVAILABLE'));
});
