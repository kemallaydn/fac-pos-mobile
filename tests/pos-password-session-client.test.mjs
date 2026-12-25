import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const id = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const expected = () => ({
  accessToken: 'test-access-token',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id, displayName: 'Kasiyer'},
});
const ok = (data, status = 200) => ({ok: true, status, json: async () => data});
const client = transport => createPosApiClient({baseUrl: 'https://staging.example.test', transport});
const kind = k => e => e instanceof PosApiFailure && e.kind === k;

test('password login calls only staging-admitted POST with no prior bearer token', async () => {
  let sent;
  const api = client(async (url, init) => {sent = {url, init}; return ok(expected());});
  assert.deepEqual(await api.passwordLogin('cashier@example.test', 'Secret 123!'), expected());
  assert.equal(sent.url, 'https://staging.example.test/api/v1/auth/password-login');
  assert.equal(sent.init.method, 'POST');
  assert.equal(sent.init.redirect, 'error');
  assert.equal(sent.init.headers.Authorization, undefined);
  assert.equal(sent.init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(sent.init.body), {
    email: 'cashier@example.test', password: 'Secret 123!',
  });
});

test('logout revokes verified bearer with a POST and no body', async () => {
  let req;
  await client(async (url, init) => {
    req = {url, init};
    return {ok: true, status: 204};
  }).logout('volatile-access-token');
  assert.equal(req.url, 'https://staging.example.test/api/v1/auth/logout');
  assert.equal(req.init.method, 'POST');
  assert.equal(req.init.headers.Authorization, 'Bearer volatile-access-token');
  assert.equal(req.init.body, undefined);
});

test('invalid password input and header injection never trigger HTTP request', async () => {
  let count = 0;
  const api = client(async () => {count++; return ok(expected());});
  await assert.rejects(api.passwordLogin('invalid-email', 'password'), kind('CONFIGURATION'));
  await assert.rejects(api.passwordLogin('staff@example.test', ''), kind('CONFIGURATION'));
  await assert.rejects(api.passwordLogin('staff@example.test', 'x'.repeat(257)), kind('CONFIGURATION'));
  await assert.rejects(api.logout('bad\r\nheader'), kind('CONFIGURATION'));
  assert.equal(count, 0);
});

test('default-disabled staging login 503 is not treated as successful authentication', async () => {
  const api = client(async () => ({ok: false, status: 503}));
  await assert.rejects(api.passwordLogin('cashier@example.test', 'password'),
    e => kind('HTTP_ERROR')(e) && e.status === 503);
});

test('wrong password 401, unprovisioned 403 and network failures are distinct', async () => {
  for (const [code, label] of [[401, 'UNAUTHORIZED'], [403, 'FORBIDDEN']]) {
    await assert.rejects(
      client(async () => ({ok: false, status: code}))
        .passwordLogin('cashier@example.test', 'password'), kind(label));
  }
  await assert.rejects(
    client(async () => {throw new Error('offline');})
      .passwordLogin('cashier@example.test', 'password'),
    kind('NETWORK_UNAVAILABLE'));
});

test('password response refuses any upstream refresh/session/identity tokens', async () => {
  const invalid = [
    {...expected(), refreshToken: 'leaked'},
    {...expected(), sessionId: 's'},
    {...expected(), identityId: 'i'},
    {...expected(), accessToken: ''},
    {...expected(), accessToken: 'bad\nheader'},
    {...expected(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'},
    {...expected(), accessTokenExpiresAt: 'not-date'},
    {...expected(), user: {...expected().user, merchantId: id}},
    {...expected(), user: {...expected().user, id: 'wrong-id'}},
    {...expected(), user: {...expected().user, displayName: ''}},
  ];
  for (const value of invalid) {
    await assert.rejects(client(async () => ok(value))
      .passwordLogin('cashier@example.test', 'password'), kind('INVALID_RESPONSE'));
  }
});

test('an uncertain logout transport does not claim server-side revocation', async () => {
  await assert.rejects(client(async () => {throw new Error('drop');})
    .logout('token'), kind('NETWORK_UNAVAILABLE'));
});


test('login rejects normalized or zone-less expiry strings and preserves valid ISO instant',async()=>{
  for(const accessTokenExpiresAt of ['2099-02-30T12:00:00Z','2099-01-01T24:00:00Z','2099-01-01','2099-01-01T12:00:00']){
    let calls=0;
    await assert.rejects(client(async()=>{calls++;return ok({...expected(),accessTokenExpiresAt});}).passwordLogin('cashier@example.test','password'),kind('INVALID_RESPONSE'));
    assert.equal(calls,1);
  }
  for(const accessTokenExpiresAt of ['2099-01-01T00:00:00.123456Z','2099-01-01T03:00:00+03:00']){
    const result={...expected(),accessTokenExpiresAt};
    assert.deepEqual(await client(async()=>ok(result)).passwordLogin('cashier@example.test','password'),result);
  }
});
