import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const id = 'fe62377f-fbf6-485d-900b-b4032c078db9';
const response = (status, data) => ({status, ok: status >= 200 && status < 300, json: async () => data});
const client = (transport, more = {}) => createPosApiClient({baseUrl: 'https://pos.example.test', transport, ...more});
const failing = (kind) => (error) => error instanceof PosApiFailure && error.kind === kind;

test('anonymous ping uses only implemented v1 route and no bearer token', async () => {
  let request;
  const api = client(async (url, init) => {request = {url, init}; return response(200, {status: 'UP'});});
  assert.deepEqual(await api.ping(), {status: 'UP'});
  assert.equal(request.url, 'https://pos.example.test/api/v1/system/ping');
  assert.equal(request.init.method, 'GET');
  assert.equal(request.init.redirect, 'error');
  assert.equal(request.init.headers.Authorization, undefined);
});

test('current user needs explicit bearer and returns only shipped DTO', async () => {
  let headers;
  const api = client(async (_url, init) => {headers = init.headers; return response(200, {id, displayName: 'Kasiyer'});});
  assert.deepEqual(await api.me('valid-test-token'), {id, displayName: 'Kasiyer'});
  assert.equal(headers.Authorization, 'Bearer valid-test-token');
});

test('does not send a request for empty or header-injection tokens', async () => {
  let count = 0;
  const api = client(async () => {count++; return response(200, {id, displayName: 'Test'});});
  await assert.rejects(api.me(' '), failing('CONFIGURATION'));
  await assert.rejects(api.me('bad\r\nheader'), failing('CONFIGURATION'));
  assert.equal(count, 0);
});

test('401 and 403 stay distinct, without assuming an error JSON envelope', async () => {
  await assert.rejects(client(async () => response(401)).me('token'), failing('UNAUTHORIZED'));
  await assert.rejects(client(async () => response(403)).me('token'), failing('FORBIDDEN'));
});

test('untrusted 500 or redirects never become successful outcomes', async () => {
  await assert.rejects(client(async () => response(500)).ping(), failing('HTTP_ERROR'));
  await assert.rejects(client(async () => response(302)).ping(), failing('HTTP_ERROR'));
});

test('invalid ping and malformed current user are rejected', async () => {
  await assert.rejects(client(async () => response(200, {status: 'DOWN'})).ping(), failing('INVALID_RESPONSE'));
  await assert.rejects(client(async () => response(200, {status: 'UP', extra: 'unexpected'})).ping(), failing('INVALID_RESPONSE'));
  await assert.rejects(client(async () => response(200, {id: 'not-a-uuid', displayName: 'Test'})).me('token'), failing('INVALID_RESPONSE'));
  await assert.rejects(client(async () => response(200, {id, displayName: ' '})).me('token'), failing('INVALID_RESPONSE'));
});

test('non-JSON body produces INVALID_RESPONSE, not an invented user', async () => {
  await assert.rejects(client(async () => ({ok: true, status: 200, json: async () => {throw new SyntaxError('bad json');}})).ping(), failing('INVALID_RESPONSE'));
});

test('transport failures are not treated as HTTP decline or authorization', async () => {
  await assert.rejects(client(async () => {throw new Error('connection dropped');}).ping(), failing('NETWORK_UNAVAILABLE'));
});

test('request timeout yields a separate failure', async () => {
  const api = client((_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new Error('aborted')), {once: true});
  }), {timeoutMs: 100});
  await assert.rejects(api.ping(), failing('TIMEOUT'));
});

test('rejects non-HTTPS, injected credentials, paths, query strings and unsafe timeouts', () => {
  const invalid = ['http://api.example.test', 'https://user:pass@api.example.test',
    'https://api.example.test/api', 'https://api.example.test/?auth=abc', 'ftp://api.example.test'];
  for (const baseUrl of invalid) assert.throws(() => createPosApiClient({baseUrl}), failing('CONFIGURATION'));
  assert.throws(() => createPosApiClient({baseUrl: 'https://api.example.test', timeoutMs: 0}), failing('CONFIGURATION'));
});

test('loopback HTTP requires explicit opt-in and never permits public HTTP', async () => {
  assert.throws(() => createPosApiClient({baseUrl: 'http://127.0.0.1:8080'}), failing('CONFIGURATION'));
  const api = createPosApiClient({baseUrl: 'http://127.0.0.1:8080', allowHttpLoopback: true,
    transport: async () => response(200, {status: 'UP'})});
  assert.deepEqual(await api.ping(), {status: 'UP'});
  assert.throws(() => createPosApiClient({baseUrl: 'http://192.168.1.4:8080', allowHttpLoopback: true}), failing('CONFIGURATION'));
});
