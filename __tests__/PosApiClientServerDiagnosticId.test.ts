import {
  createPosApiClient, PosApiFailure,
  type HttpResponse, type HttpTransport,
} from '../src/infrastructure/http/PosApiClient';

const baseUrl = 'https://pos.example.test';
const id = 'a1b2c3d4-e5f6-4a11-8abc-0123456789ab';
const headers = (value: string) => ({get: jest.fn((name: string) =>
  name === 'X-Request-Id' ? value : null)});

test.each([
  [401, 'UNAUTHORIZED'],
  [403, 'FORBIDDEN'],
  [503, 'HTTP_ERROR'],
] as const)('%d preserves server request ID on HTTP error without any retry', async (status, kind) => {
  const response: HttpResponse = {
    ok: false, status, headers: headers(id),
    json: async () => ({secret: 'must-not-read'}),
  };
  const transport: HttpTransport = jest.fn(async () => response);
  const client = createPosApiClient({baseUrl, transport});
  await expect(client.ping()).rejects.toMatchObject({
    kind, status, diagnosticRequestId: id,
  });
  expect(response.headers?.get).toHaveBeenCalledWith('X-Request-Id');
  expect(transport).toHaveBeenCalledTimes(1);
});

test.each([
  'Bearer some-secret',
  'a1b2c3d4-e5f6-1a11-8abc-0123456789ab',
  'a1b2c3d4-e5f6-4a11-0abc-0123456789ab',
  'a1b2c3d4-e5f6-4a11-8abc-0123456789ab\nAuthorization: token',
  '',
] as const)('invalid or spoofed response header cannot enter diagnostic state', async candidate => {
  const transport: HttpTransport = jest.fn(async () => ({
    ok: false, status: 503, headers: headers(candidate),
    json: async () => ({}),
  }));
  const client = createPosApiClient({baseUrl, transport});
  try {
    await client.ping();
    throw new Error('expected error');
  } catch (error) {
    expect(error).toBeInstanceOf(PosApiFailure);
    expect((error as PosApiFailure).kind).toBe('HTTP_ERROR');
    expect((error as PosApiFailure).diagnosticRequestId).toBeUndefined();
    expect((error as Error).message).not.toContain(candidate || 'Bearer');
  }
});

test('an unreadable optional native header never changes the server HTTP error', async () => {
  const transport: HttpTransport = jest.fn(async () => ({
    ok: false, status: 503,
    headers: {get: () => {throw new Error('sensitive native error');}},
    json: async () => ({}),
  }));
  await expect(createPosApiClient({baseUrl, transport}).ping())
    .rejects.toMatchObject({kind: 'HTTP_ERROR', status: 503});
});

test('invalid response JSON carries only the server ID, not payload values', async () => {
  const transport: HttpTransport = jest.fn(async () => ({
    ok: true, status: 200, headers: headers(id),
    json: async () => {throw new Error('secret server payload');},
  }));
  await expect(createPosApiClient({baseUrl, transport}).ping())
    .rejects.toMatchObject({kind: 'INVALID_RESPONSE', diagnosticRequestId: id});
});

test('body timeout keeps server code and does not repeat the HTTP request', async () => {
  jest.useFakeTimers();
  try {
    const transport: HttpTransport = jest.fn(async () => ({
      ok: true, status: 200, headers: headers(id),
      json: async () => new Promise<unknown>(() => {}),
    }));
    const client = createPosApiClient({baseUrl, transport, timeoutMs: 1000});
    const failure = expect(client.ping()).rejects.toMatchObject({
      kind: 'TIMEOUT', diagnosticRequestId: id,
    });
    await jest.advanceTimersByTimeAsync(1000);
    await failure;
    expect(transport).toHaveBeenCalledTimes(1);
  } finally {
    jest.clearAllTimers(); jest.useRealTimers();
  }
});

test('a local validation error and transport timeout carry no fake server ID', async () => {
  const transport: HttpTransport = jest.fn(
    async () => new Promise<HttpResponse>(() => {}),
  );
  const client = createPosApiClient({baseUrl, transport, timeoutMs: 1000});
  jest.useFakeTimers();
  try {
    const failure = expect(client.ping()).rejects.toMatchObject({kind: 'TIMEOUT'});
    await jest.advanceTimersByTimeAsync(1000);
    await failure;
    expect(transport).toHaveBeenCalledTimes(1);
  } finally {
    jest.clearAllTimers(); jest.useRealTimers();
  }
  await expect(client.me('')).rejects.toMatchObject({
    kind: 'CONFIGURATION',
  });
  expect(transport).toHaveBeenCalledTimes(1);
});
