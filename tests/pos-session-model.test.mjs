import test from 'node:test';
import assert from 'node:assert/strict';
import {selectAuthorizedStore, sessionHasValidScope, sessionExpiryTimerDelayMs} from '../src/features/session/posSessionModel.ts';

const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const context = {
  userId,
  merchants: [
    {id: merchantId, name: 'İşletme', role: 'CASHIER',
      stores: [{id: storeId, code: 'STORE-A', name: 'Yetkili mağaza'}]},
  ],
};
const snapshot = {
  accessToken: 'volatile-mock',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context,
};

test('store selection comes exclusively from the backend-authorized scope', () => {
  assert.deepEqual(selectAuthorizedStore(context, merchantId, storeId), {
    merchantId, storeId, merchantName: 'İşletme', storeName: 'Yetkili mağaza',
  });
  assert.equal(selectAuthorizedStore(context, 'different-merchant', storeId), null);
  assert.equal(selectAuthorizedStore(context, merchantId, 'unassigned'), null);
  assert.equal(selectAuthorizedStore({userId, merchants: []}, merchantId, storeId), null);
});

test('valid session requires same identity and nonexpired JWT', () => {
  assert.equal(sessionHasValidScope(snapshot, Date.parse('2098-01-01T00:00:00Z')), true);
  assert.equal(sessionHasValidScope(snapshot, Date.parse('2100-01-01T00:00:00Z')), false);
  assert.equal(sessionHasValidScope(null), false);
  assert.equal(sessionHasValidScope({
    ...snapshot, context: {...context, userId: '0bc67664-4fe2-4552-8c19-0fcb89e47658'},
  }), false);
  assert.equal(sessionHasValidScope({...snapshot, accessTokenExpiresAt: 'invalid'}), false);
});

test('store selection never includes terminal activation, money or sale flags', () => {
  const choice = selectAuthorizedStore(context, merchantId, storeId);
  assert.deepEqual(Object.keys(choice).sort(),
    ['merchantId', 'merchantName', 'storeId', 'storeName']);
});

test('bounded timer expires at exact deadline and rejects invalid clock values', () => {
  const start = Date.parse('2098-12-31T23:59:59Z');
  assert.equal(sessionExpiryTimerDelayMs(snapshot, start), 1000);
  assert.equal(sessionExpiryTimerDelayMs(snapshot, start + 1000), 0);
  assert.equal(sessionExpiryTimerDelayMs(snapshot, start + 1001), 0);
  assert.equal(sessionExpiryTimerDelayMs(snapshot, Date.parse('2026-01-01T00:00:00Z')), 2147483647);
  assert.equal(sessionExpiryTimerDelayMs({...snapshot, accessTokenExpiresAt: 'broken'}, start), 0);
  assert.equal(sessionExpiryTimerDelayMs(snapshot, NaN), 0);
});


test('invalid bearer or malformed actor context cannot leave a valid UI scope', () => {
  for (const accessToken of ['', '   ', 'x\r\ny', null, 123]) {
    assert.equal(sessionHasValidScope({...snapshot, accessToken}), false);
  }
  for (const user of [null, {}, {id:''}, {id:123}]) {
    assert.equal(sessionHasValidScope({...snapshot, user}), false);
  }
  for (const context of [null, {}, {userId, merchants:null}]) {
    assert.equal(sessionHasValidScope({...snapshot, context}), false);
  }
  assert.equal(sessionHasValidScope(snapshot), true);
});


test('malformed but parseable expiry denies UI and timer; valid time zone remains exact',()=>{
  const now=Date.parse('2098-12-31T23:59:59Z');
  for(const accessTokenExpiresAt of ['2099-02-30T12:00:00Z','2099-01-01T24:00:00Z','2099-01-01','2099-01-01T12:00:00']){
    const changed={...snapshot,accessTokenExpiresAt};
    assert.equal(sessionHasValidScope(changed,now),false);
    assert.equal(sessionExpiryTimerDelayMs(changed,now),0);
  }
  const offset={...snapshot,accessTokenExpiresAt:'2099-01-01T03:00:00.123456+03:00'};
  assert.equal(sessionHasValidScope(offset,now),true);
  assert.equal(sessionExpiryTimerDelayMs(offset,now),1123);
});
