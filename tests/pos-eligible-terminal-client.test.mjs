import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const args = {
  accessToken: 'secret-token',
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
};
const id = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const ok = value => ({ok: true, status: 200, json: async () => value});
const client = transport => createPosApiClient({
  baseUrl: 'https://pos.example.test', transport,
});
const fails = kind => e => e instanceof PosApiFailure && e.kind === kind;

test('eligible terminal selection calls only read-only bearer JWT API with scoped UUIDs', async () => {
  let actual;
  const response = {terminals: [{id, code: 'POS-01'}]};
  const result = await client(async (url, init) => {
    actual = {url, init};
    return ok(response);
  }).eligibleTerminals(args);
  assert.deepEqual(result, response);
  const url = new URL(actual.url);
  assert.equal(url.pathname, '/api/v1/terminals/eligible');
  assert.equal(url.searchParams.get('merchantId'), args.merchantId);
  assert.equal(url.searchParams.get('storeId'), args.storeId);
  assert.equal(url.searchParams.size, 2);
  assert.equal(actual.init.headers.Authorization, 'Bearer secret-token');
  assert.equal(actual.init.method, 'GET');
  assert.equal(actual.init.redirect, 'error');
  assert.equal(actual.init.body, undefined);
});

test('valid authorized empty terminal list does not invent a fallback terminal', async () => {
  assert.deepEqual(await client(async () => ok({terminals: []})).eligibleTerminals(args),
    {terminals: []});
});

test('malformed or credential-bearing terminal lists fail closed', async () => {
  const variants = [
    null, {}, {terminals: null}, {terminals: {}},
    {terminals: [], merchantId: args.merchantId},
    {terminals: [{id, code: 'POS-01', credential: 'secret'}]},
    {terminals: [{id: 'wrong', code: 'POS-01'}]},
    {terminals: [{id, code: ''}]},
    {terminals: [{id, code: 'a'.repeat(41)}]},
    {terminals: [{id, code: 'POS-01'}, {id, code: 'POS-02'}]},
    {terminals: [{id, code: 'POS-01'},
      {id: 'ab4ed90e-cdf9-4d42-a32e-f62c276c4300', code: 'POS-01'}]},
    {terminals: Array.from({length: 101}, () => ({id, code: 'POS-1'}))},
  ];
  for (const response of variants) {
    await assert.rejects(client(async () => ok(response)).eligibleTerminals(args),
      fails('INVALID_RESPONSE'));
  }
});

test('invalid bearer or merchant/store UUID is blocked before any network call', async () => {
  let calls = 0;
  const api = client(async () => {calls++; return ok({terminals: []});});
  for (const query of [
    {...args, accessToken: 'bad\nheader'},
    {...args, storeId: 'forged'},
    {...args, merchantId: 'other'},
  ]) {
    await assert.rejects(api.eligibleTerminals(query), fails('CONFIGURATION'));
  }
  assert.equal(calls, 0);
});

test('401/403/503 and offline never become an active terminal', async () => {
  for (const status of [401, 403, 503]) {
    const api = client(async () => ({ok: false, status, json: async () => null}));
    await assert.rejects(api.eligibleTerminals(args),
      fails(status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : 'HTTP_ERROR'));
  }
  await assert.rejects(client(async () => {throw new Error('offline');}).eligibleTerminals(args),
    fails('NETWORK_UNAVAILABLE'));
});
