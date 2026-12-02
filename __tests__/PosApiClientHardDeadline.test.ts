import {
  createPosApiClient,
  type HttpResponse,
  type HttpTransport,
} from '../src/infrastructure/http/PosApiClient';

/**
 * A native fetch adapter may ignore AbortSignal. The HTTP deadline must still
 * complete a caller with TIMEOUT; it never retries a write or trusts late data.
 */
beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

const baseUrl = 'https://pos.example.test';
const okPing: HttpResponse = {
  ok: true,
  status: 200,
  json: async () => ({status: 'UP'}),
};

test('transport ignores abort: ping rejects at deadline without late success', async () => {
  let release!: (response: HttpResponse) => void;
  let capturedSignal: AbortSignal | undefined;
  const pending = new Promise<HttpResponse>(resolve => {release = resolve;});
  const transport: HttpTransport = jest.fn(async (_url, init) => {
    capturedSignal = init.signal;
    return pending; // Intentionally ignores abort.
  });
  const client = createPosApiClient({baseUrl, transport, timeoutMs: 6000});
  const pendingPing = client.ping();
  const failure = expect(pendingPing).rejects.toMatchObject({kind: 'TIMEOUT'});

  await jest.advanceTimersByTimeAsync(6000);
  await failure;
  expect(capturedSignal?.aborted).toBe(true);
  expect(transport).toHaveBeenCalledTimes(1);

  release(okPing); // Late 200 MUST NOT change the rejected result.
  await Promise.resolve();
  expect(transport).toHaveBeenCalledTimes(1);
});

test('200 response with a hanging JSON body also hits the same deadline', async () => {
  const transport: HttpTransport = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: () => new Promise<unknown>(() => {}), // Ignores abort.
  }));
  const client = createPosApiClient({baseUrl, transport, timeoutMs: 1000});
  const failure = expect(client.ping()).rejects.toMatchObject({kind: 'TIMEOUT'});
  await jest.advanceTimersByTimeAsync(1000);
  await failure;
  expect(transport).toHaveBeenCalledTimes(1);
});

test('a timed-out explicit POST stays UNKNOWN and is never automatically resent', async () => {
  const transport: HttpTransport = jest.fn(
    async () => new Promise<HttpResponse>(() => {}),
  );
  const client = createPosApiClient({baseUrl, transport, timeoutMs: 1000});
  const failure = expect(client.logout('test-only-opaque-token'))
    .rejects.toMatchObject({kind: 'TIMEOUT'});

  await jest.advanceTimersByTimeAsync(1000);
  await failure;
  expect(transport).toHaveBeenCalledTimes(1);
  const call = jest.mocked(transport).mock.calls[0];
  expect(call[0]).toBe(baseUrl + '/api/v1/auth/logout');
  expect(call[1].method).toBe('POST');
  expect(call[1].signal.aborted).toBe(true);
});

test('new explicit ping after a timeout can complete, without any implicit retry', async () => {
  let count = 0;
  const transport: HttpTransport = jest.fn(async () => {
    count += 1;
    if (count === 1) return new Promise<HttpResponse>(() => {});
    return okPing;
  });
  const client = createPosApiClient({baseUrl, transport, timeoutMs: 1000});

  const failure = expect(client.ping()).rejects.toMatchObject({kind: 'TIMEOUT'});
  await jest.advanceTimersByTimeAsync(1000);
  await failure;
  expect(transport).toHaveBeenCalledTimes(1);
  await expect(client.ping()).resolves.toEqual({status: 'UP'});
  expect(transport).toHaveBeenCalledTimes(2);
});

test.each([401, 403] as const)(
  'completed HTTP %d keeps its authorization failure instead of becoming timeout',
  async status => {
    const transport: HttpTransport = jest.fn(async () => ({
      ok: false,
      status,
      json: async () => ({}),
    }));
    const client = createPosApiClient({baseUrl, transport, timeoutMs: 1000});
    await expect(client.ping()).rejects.toMatchObject({
      kind: status === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN', status,
    });
    expect(jest.getTimerCount()).toBe(0);
  },
);
