import {NativeModules, Platform} from 'react-native';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import {currentCategoryReviewNative, createRuntimeCategoryReviewOperator}
  from '../src/features/catalog/createRuntimeCategoryReviewOperator';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const uid = (n: number) => '47b92363-b8a2-4cc3-8dc1-a27782a282' + String(n).padStart(2, '0');
const [actorId, merchantId, storeId, categoryId, requestId] = [1, 2, 3, 4, 5].map(uid);
const origin = 'https://pos.example.test';
const scope = {origin, actorId, merchantId, storeId};
const target = {categoryId, expectedVersion: '0', decision: 'NEEDS_REVISION'} as const;
const pending = {...target, requestId};
const readiness = {merchantId, storeId, categoryId, expectedVersion: '0', status: 'REVIEW_ONLY_UNVERIFIED'};
const input = {baseUrl: origin, accessToken: 'MEMORY_TOKEN', merchantId, storeId, categoryId};
const originalOS = Object.getOwnPropertyDescriptor(Platform, 'OS')!;
const originalDebug = __DEV__;
const originalNative = NativeModules.FacCategoryReviewJournal;
function nativePort() {
  return {submissionEnabled: true, pending: jest.fn().mockResolvedValue(pending),
    prepare: jest.fn().mockResolvedValue(pending), observe: jest.fn().mockResolvedValue(true)};
}
function setup() {
  const port = nativePort();
  NativeModules.FacCategoryReviewJournal = port;
  const read = jest.fn().mockResolvedValue(readiness);
  jest.mocked(createPosApiClient).mockReturnValue({
    getInternalCategoryReviewReadiness: read,
  } as unknown as ReturnType<typeof createPosApiClient>);
  return {port, read, runtime: createRuntimeCategoryReviewOperator(port)};
}
beforeEach(() => {
  jest.clearAllMocks();
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});
  Reflect.set(globalThis, '__DEV__', true);
});
afterEach(() => {
  Object.defineProperty(Platform, 'OS', originalOS);
  Reflect.set(globalThis, '__DEV__', originalDebug);
  NativeModules.FacCategoryReviewJournal = originalNative;
});

test('creation is inert; explicit operations use exact native journal and strict readiness client', async () => {
  const {port, read, runtime} = setup();
  expect(currentCategoryReviewNative()).toBe(port);
  expect(runtime.available()).toBe(true);
  expect(createPosApiClient).not.toHaveBeenCalled();
  for (const method of [port.pending, port.prepare, port.observe]) expect(method).not.toHaveBeenCalled();
  await expect(runtime.readReadiness({...input, baseUrl: origin + '/'})).resolves.toEqual(readiness);
  expect(createPosApiClient).toHaveBeenCalledWith({baseUrl: origin, timeoutMs: 8000});
  expect(read).toHaveBeenCalledWith({accessToken: input.accessToken, merchantId, storeId, categoryId});
  await expect(runtime.journal.pending(scope)).resolves.toEqual(pending);
  await expect(runtime.journal.prepare(scope, target)).resolves.toEqual(pending);
  await expect(runtime.journal.observe(scope, pending)).resolves.toBeUndefined();
  expect(port.pending).toHaveBeenCalledWith(origin, actorId, merchantId, storeId);
  expect(port.prepare).toHaveBeenCalledWith(origin, actorId, merchantId, storeId,
    categoryId, '0', 'NEEDS_REVISION');
  expect(port.observe).toHaveBeenCalledWith(origin, actorId, merchantId, storeId,
    categoryId, '0', 'NEEDS_REVISION', requestId);
});

test.each(['missing', 'replacement', 'disabled', 'release', 'ios'] as const)(
  'runtime rejects %s before native or HTTP work', async mode => {
    const {runtime, port, read} = setup();
    const replacement = nativePort();
    if (mode === 'missing') NativeModules.FacCategoryReviewJournal = undefined;
    if (mode === 'replacement') NativeModules.FacCategoryReviewJournal = replacement;
    if (mode === 'disabled') port.submissionEnabled = false;
    if (mode === 'release') Reflect.set(globalThis, '__DEV__', false);
    if (mode === 'ios') Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
    expect(runtime.available()).toBe(false);
    await expect(runtime.readReadiness(input)).rejects.toThrow();
    await expect(runtime.journal.pending(scope)).rejects.toThrow();
    await expect(runtime.journal.prepare(scope, target)).rejects.toThrow();
    await expect(runtime.journal.observe(scope, pending)).rejects.toThrow();
    expect(createPosApiClient).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    for (const method of [port.pending, port.prepare, port.observe,
      replacement.pending, replacement.prepare, replacement.observe]) expect(method).not.toHaveBeenCalled();
  },
);

test.each(['pending', 'prepare', 'observe', 'readiness'] as const)(
  'in-flight %s cannot return success after native port replacement', async method => {
    const {runtime, port, read} = setup();
    const replacement = nativePort();
    let complete!: (value: unknown) => void;
    const deferred = new Promise<unknown>(resolve => {complete = resolve;});
    if (method === 'readiness') read.mockReturnValueOnce(deferred);
    else port[method].mockReturnValueOnce(deferred);
    const result = method === 'readiness' ? runtime.readReadiness(input) :
      method === 'pending' ? runtime.journal.pending(scope) :
        method === 'prepare' ? runtime.journal.prepare(scope, target) : runtime.journal.observe(scope, pending);
    NativeModules.FacCategoryReviewJournal = replacement;
    complete(method === 'readiness' ? readiness : method === 'observe' ? true : pending);
    await expect(result).rejects.toThrow();
    expect(runtime.available()).toBe(false);
    for (const replacementCall of [replacement.pending, replacement.prepare, replacement.observe]) {
      expect(replacementCall).not.toHaveBeenCalled();
    }
    expect(port.observe).toHaveBeenCalledTimes(method === 'observe' ? 1 : 0);
    expect(port.prepare).toHaveBeenCalledTimes(method === 'prepare' ? 1 : 0);
  },
);

test.each(['http://pos.example.test', origin + '/api', origin + '?x=1', 'https://u:p@pos.example.test'])(
  'invalid origin never dispatches readiness: %s', async baseUrl => {
    const {runtime, read} = setup();
    await expect(runtime.readReadiness({...input, baseUrl})).rejects.toThrow();
    expect(createPosApiClient).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  },
);

test('strict readiness rejection and invalid native observation are not converted to success', async () => {
  const {runtime, port, read} = setup();
  read.mockRejectedValueOnce(new Error('denied'));
  port.observe.mockResolvedValueOnce(false);
  await expect(runtime.readReadiness(input)).rejects.toThrow('denied');
  await expect(runtime.journal.observe(scope, pending)).rejects.toThrow();
  expect(read).toHaveBeenCalledTimes(1);
  expect(port.observe).toHaveBeenCalledTimes(1);
});

test.each(['missing', 'replacement', 'disabled'] as const)(
  'observed %s permanently invalidates the old runtime even if the same port returns', async mode => {
    const {runtime, port, read} = setup();
    expect(runtime.available()).toBe(true);
    if (mode === 'missing') NativeModules.FacCategoryReviewJournal = undefined;
    if (mode === 'replacement') NativeModules.FacCategoryReviewJournal = {...port};
    if (mode === 'disabled') port.submissionEnabled = false;
    expect(runtime.available()).toBe(false);
    NativeModules.FacCategoryReviewJournal = port;
    port.submissionEnabled = true;
    expect(runtime.available()).toBe(false);
    await expect(runtime.readReadiness(input)).rejects.toThrow();
    await expect(runtime.journal.pending(scope)).rejects.toThrow();
    await expect(runtime.journal.prepare(scope, target)).rejects.toThrow();
    await expect(runtime.journal.observe(scope, pending)).rejects.toThrow();
    expect(createPosApiClient).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    for (const method of [port.pending, port.prepare, port.observe]) {
      expect(method).not.toHaveBeenCalled();
    }
    const fresh = createRuntimeCategoryReviewOperator(port);
    expect(fresh.available()).toBe(true);
    await expect(fresh.journal.pending(scope)).resolves.toEqual(pending);
  },
);
