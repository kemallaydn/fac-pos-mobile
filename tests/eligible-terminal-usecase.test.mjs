import test from 'node:test';
import assert from 'node:assert/strict';
import {createEligibleTerminalLoader} from
  '../src/features/terminal/eligibleTerminalUseCase.ts';

const uid = '6b872b20-f751-4fb6-9e8e-2a69fd4fac32';
const mid = '322b216f-b3ac-42c9-a484-b5c8461233a8';
const sid = '1e87ea37-cd2b-4426-aad7-a4be39c239ef';
const session = {
  accessToken: 'SECRET_DO_NOT_ECHO',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: uid, displayName: 'Cashier'},
  context: {userId: uid, merchants: [{id: mid, name: 'Real Merchant',
    role: 'CASHIER', stores: [{id: sid, code: 'ONE', name: 'Real Store'}]}]},
};
const selection = {merchantId: mid, storeId: sid, merchantName: 'FAKE',
  storeName: 'FAKE'};
const terminals = [{id: 'terminal-a', code: 'POS-A'}];

function input(read, isCurrent = () => true) {
  return {session, selectedStore: selection, read, isCurrent};
}
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {resolve = res; reject = rej;});
  return {promise, resolve, reject};
}

test('trusted context is used, never mutable local store labels', async () => {
  const loader = createEligibleTerminalLoader();
  const requests = [];
  const result = await loader.load(input(async query => {
    requests.push(query);
    return {terminals};
  }));
  assert.deepEqual(result, {kind: 'LOADED', terminals});
  assert.deepEqual(requests, [{merchantId: mid, storeId: sid,
    accessToken: 'SECRET_DO_NOT_ECHO'}]);
  assert.equal(loader.isLoading(), false);
  assert.ok(!JSON.stringify(result).includes('SECRET_DO_NOT_ECHO'));
});

test('invalid/expired/foreign scope refuses to call the port', async () => {
  const loader = createEligibleTerminalLoader();
  let calls = 0;
  const read = async () => {calls++; return {terminals};};
  const variants = [
    {...input(read), session: null},
    {...input(read), selectedStore: {...selection, storeId: 'foreign'}},
    {...input(read), session: {...session, context: {
      ...session.context, userId: 'foreign'}}},
    {...input(read), session: {...session,
      accessTokenExpiresAt: '2000-01-01T00:00:00Z'}},
    {...input(read), isCurrent: () => false},
  ];
  for (const sample of variants) {
    assert.equal((await loader.load(sample)).kind, 'DENIED');
  }
  assert.equal(calls, 0);
});

test('rapid second load is synchronously rejected while first awaits I/O', async () => {
  const loader = createEligibleTerminalLoader();
  const inFlight = deferred();
  let calls = 0;
  const read = async () => {calls++; return inFlight.promise;};
  const first = loader.load(input(read));
  assert.equal(loader.isLoading(), true);
  assert.equal((await loader.load(input(read))).kind, 'IGNORED');
  assert.equal(calls, 1);
  inFlight.resolve({terminals});
  assert.equal((await first).kind, 'LOADED');
  assert.equal(loader.isLoading(), false);
});

test('invalidating old request cannot overwrite or release newer load', async () => {
  const loader = createEligibleTerminalLoader();
  const oldDeferred = deferred();
  const nextDeferred = deferred();
  const old = loader.load(input(() => oldDeferred.promise));
  loader.invalidate();
  const newer = loader.load(input(() => nextDeferred.promise));
  assert.equal(loader.isLoading(), true);
  oldDeferred.resolve({terminals: [{id: 'stale', code: 'OLD'}]});
  assert.deepEqual(await old, {kind: 'STALE', terminals: []});
  assert.equal(loader.isLoading(), true);
  nextDeferred.resolve({terminals});
  assert.deepEqual(await newer, {kind: 'LOADED', terminals});
  assert.equal(loader.isLoading(), false);
});

test('expired during I/O or changed view context never reveals terminals', async () => {
  const loader = createEligibleTerminalLoader();
  const task = deferred();
  let visible = true;
  const pending = loader.load(input(() => task.promise, () => visible));
  visible = false;
  task.resolve({terminals});
  assert.equal((await pending).kind, 'STALE');
  assert.equal(loader.isLoading(), false);
  const expiring = {...session,
    accessTokenExpiresAt: '2026-11-28T00:00:01Z'};
  const invalid = await loader.load({...input(async () => ({terminals})),
    session: expiring});
  assert.equal(invalid.kind, 'DENIED');
});

test('port errors fail closed and release the gate for retry', async () => {
  const loader = createEligibleTerminalLoader();
  await assert.rejects(() => loader.load(input(async () => {
    throw new Error('network offline');
  })), /network offline/);
  assert.equal(loader.isLoading(), false);
  assert.equal((await loader.load(input(async () => ({terminals})))).kind, 'LOADED');
  const pending = deferred();
  const old = loader.load(input(() => pending.promise));
  loader.invalidate();
  pending.reject(new Error('old tenant request'));
  assert.equal((await old).kind, 'STALE');
});

test('in-place switch to another authorized store discards old terminal response', async () => {
  const loader = createEligibleTerminalLoader();
  const otherStoreId = '0dc4a1c0-7c0d-42b9-9bc0-83cc0eb13887';
  const changingSession = {
    ...session,
    context: {...session.context, merchants: [{
      ...session.context.merchants[0],
      stores: [...session.context.merchants[0].stores,
        {id: otherStoreId, code: 'TWO', name: 'Another authorized store'}],
    }]},
  };
  const changingSelection = {...selection};
  const task = deferred();
  const pending = loader.load({
    session: changingSession, selectedStore: changingSelection,
    read: () => task.promise, isCurrent: () => true,
  });
  changingSelection.storeId = otherStoreId;
  task.resolve({terminals});
  assert.deepEqual(await pending, {kind: 'STALE', terminals: []});
  assert.equal(loader.isLoading(), false);
});

test('in-place token rotation discards old terminal response', async () => {
  const loader = createEligibleTerminalLoader();
  const changingSession = {...session};
  const task = deferred();
  const pending = loader.load({
    session: changingSession, selectedStore: selection,
    read: () => task.promise, isCurrent: () => true,
  });
  changingSession.accessToken = 'ROTATED_SECRET';
  task.resolve({terminals});
  assert.deepEqual(await pending, {kind: 'STALE', terminals: []});
  assert.equal(loader.isLoading(), false);
});


test('in-place actor and context replacement with same token/store discards old terminal response', async () => {
  const loader=createEligibleTerminalLoader();
  const changed={...session};
  const pending=deferred();
  const read=loader.load({...input(()=>pending.promise),session:changed});
  const newId='6d90a095-19d5-4aad-9908-144b43bed051';
  changed.user={...session.user,id:newId};
  changed.context={...session.context,userId:newId};
  pending.resolve({terminals});
  assert.deepEqual(await read,{kind:'STALE',terminals:[]});
  assert.equal(loader.isLoading(),false);
});

test('in-place merchant role change discards pending terminal eligibility', async () => {
  const loader=createEligibleTerminalLoader();
  const changed={...session,context:{...session.context,merchants:session.context.merchants.map(m=>({...m}))}};
  const pending=deferred();
  const read=loader.load({...input(()=>pending.promise),session:changed});
  changed.context.merchants[0].role='AUDITOR';
  pending.resolve({terminals});
  assert.deepEqual(await read,{kind:'STALE',terminals:[]});
  assert.equal(loader.isLoading(),false);
});
