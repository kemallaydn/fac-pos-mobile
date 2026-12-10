import {createCategoryReviewJournal, isNativeCategoryReviewJournal} from '../src/infrastructure/sqlite/CategoryReviewJournal';

const uid = (n: number) => '47b92363-b8a2-4cc3-8dc1-a27782a282' + String(n).padStart(2, '0');
const scope = {origin: 'https://pos.example.test', actorId: uid(1), merchantId: uid(2), storeId: uid(3)};
const target = {categoryId: uid(4), expectedVersion: '0', decision: 'NEEDS_REVISION' as const};
const record = {...target, requestId: uid(5)};
const scopeArgs = [scope.origin, scope.actorId, scope.merchantId, scope.storeId];
const targetArgs = [target.categoryId, target.expectedVersion, target.decision];

function setup() {
  let stored: unknown = null;
  const native = {
    submissionEnabled: true,
    pending: jest.fn().mockImplementation(async () => stored),
    prepare: jest.fn().mockImplementation(async () => {stored = record; return stored;}),
    observe: jest.fn().mockImplementation(async () => {stored = null; return true;}),
  };
  const getNative = jest.fn().mockReturnValue(native);
  return {native, getNative, journal: createCategoryReviewJournal(getNative)};
}

test('exact native scope and target round trip preserves the committed request', async () => {
  const {native, journal} = setup();
  await expect(journal.pending(scope)).resolves.toBeNull();
  await expect(journal.prepare(scope, target)).resolves.toEqual(record);
  await expect(journal.pending(scope)).resolves.toEqual(record);
  expect(native.pending).toHaveBeenCalledWith(...scopeArgs);
  expect(native.prepare).toHaveBeenCalledWith(...scopeArgs, ...targetArgs);
  await expect(journal.observe(scope, record)).resolves.toBeUndefined();
  expect(native.observe).toHaveBeenCalledWith(...scopeArgs, ...targetArgs, record.requestId);
  await expect(journal.pending(scope)).resolves.toBeNull();
});

test.each([undefined, null, {}, {submissionEnabled: false},
  {submissionEnabled: 'true', pending: jest.fn(), prepare: jest.fn(), observe: jest.fn()},
  {submissionEnabled: true, pending: jest.fn(), prepare: jest.fn()},
])('missing or disabled port is not an empty journal %#', async value => {
  expect(isNativeCategoryReviewJournal(value)).toBe(false);
  const journal = createCategoryReviewJournal(jest.fn().mockReturnValue(value));
  await expect(journal.pending(scope)).rejects.toThrow();
  await expect(journal.prepare(scope, target)).rejects.toThrow();
  await expect(journal.observe(scope, record)).rejects.toThrow();
});

test.each([
  {...scope, origin: scope.origin + '/'}, {...scope, origin: 'http://pos.example.test'},
  {...scope, origin: 'https://pos.example.test:443'},
  {...scope, origin: 'https://USER@pos.example.test'},
  {...scope, origin: scope.origin + '?a=1'}, {...scope, actorId: 'bad'},
  {...scope, merchantId: scope.merchantId.toUpperCase()},
  {...scope, storeId: scope.storeId + '\n'},
])('rejects noncanonical or invalid scope before native call %#', async invalid => {
  const {native, journal} = setup();
  await expect(journal.pending(invalid)).rejects.toThrow();
  await expect(journal.prepare(invalid, target)).rejects.toThrow();
  await expect(journal.observe(invalid, record)).rejects.toThrow();
  expect(native.pending).not.toHaveBeenCalled();
  expect(native.prepare).not.toHaveBeenCalled();
  expect(native.observe).not.toHaveBeenCalled();
});

test.each(['01', '-1', '1.0', '1\n', '1000000000000', ''])(
  'rejects invalid expected version %s before native call', async expectedVersion => {
    const {native, journal} = setup();
    await expect(journal.prepare(scope, {...target, expectedVersion})).rejects.toThrow();
    expect(native.prepare).not.toHaveBeenCalled();
  },
);

test('maximum expected version passes as an exact string', async () => {
  const {native, journal} = setup();
  const max = {...target, expectedVersion: '999999999999'};
  native.prepare.mockResolvedValueOnce({...max, requestId: record.requestId});
  await expect(journal.prepare(scope, max)).resolves.toEqual({...max, requestId: record.requestId});
  expect(native.prepare).toHaveBeenCalledWith(...scopeArgs, max.categoryId,
    max.expectedVersion, max.decision);
});

test.each([
  undefined, [], {}, {...record, extra: true}, {...record, requestId: 'bad'},
  {...record, requestId: record.requestId.replace('-4cc3-', '-1cc3-')},
  {...record, requestId: record.requestId.replace('-8dc1-', '-7dc1-')},
  {...record, expectedVersion: 0}, {...record, expectedVersion: '00'},
  {...record, decision: 'APPROVED'}, {...record, categoryId: uid(4).toUpperCase()},
])('malformed native record cannot be read or prepared %#', async value => {
  const {native, journal} = setup();
  native.pending.mockResolvedValueOnce(value);
  native.prepare.mockResolvedValueOnce(value);
  await expect(journal.pending(scope)).rejects.toThrow();
  await expect(journal.prepare(scope, target)).rejects.toThrow();
});

test.each([
  {...record, categoryId: uid(7)}, {...record, expectedVersion: '1'},
  {...record, decision: 'READY_FOR_FURTHER_VERIFICATION'}, null,
])('native preparation cannot substitute target %#', async value => {
  const {native, journal} = setup();
  native.prepare.mockResolvedValueOnce(value);
  await expect(journal.prepare(scope, target)).rejects.toThrow();
});

test.each([false, undefined, null, 'true', 1])(
  'observe requires literal native acknowledgment %#', async value => {
    const {native, journal} = setup();
    native.observe.mockResolvedValueOnce(value);
    await expect(journal.observe(scope, record)).rejects.toThrow();
  },
);

test('dispatch snapshots target values and never retries a rejected operation', async () => {
  const {native, journal} = setup();
  const mutable = {...target};
  native.prepare.mockImplementationOnce(async () => {
    mutable.expectedVersion = '1';
    return record;
  });
  await expect(journal.prepare(scope, mutable)).resolves.toEqual(record);
  expect(native.prepare).toHaveBeenCalledWith(...scopeArgs, ...targetArgs);
  native.observe.mockRejectedValueOnce(new Error('lost response'));
  await expect(journal.observe(scope, record)).rejects.toThrow();
  expect(native.observe).toHaveBeenCalledTimes(1);
});
