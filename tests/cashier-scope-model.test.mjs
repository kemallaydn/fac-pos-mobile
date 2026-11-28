import test from 'node:test';
import assert from 'node:assert/strict';
import {describeCashierScope} from '../src/features/session/cashierScopeModel.ts';

const userId = 'a6a6f0c6-0146-4c30-8c0c-42cb124bec3a';
const merchantId = '8895071f-52fa-4a84-a378-960f9f1ce327';
const storeId = '07a79768-b532-4d9e-abcd-f9e97544be0a';
const expiry = '2099-01-01T00:00:00.000Z';
const session = {
  accessToken: 'SECRET_NEVER_RENDER',
  accessTokenExpiresAt: expiry,
  user: {id: userId, displayName: 'Örnek Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Yetkili İşletme', role: 'CASHIER',
    stores: [{id: storeId, code: 'STORE-01', name: 'Merkez'}],
  }]},
};
const selection = {merchantId, storeId, merchantName: 'YANLIŞ MERCHANT',
  storeName: 'YANLIŞ STORE'};

test('no login, expired token or wrong user never disclose identity', () => {
  for (const snapshot of [
    null,
    {...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z'},
    {...session, context: {...session.context, userId: 'different'}},
  ]) {
    const r = describeCashierScope(snapshot, selection, Date.parse('2026-11-28'));
    assert.equal(r.status, 'SIGNED_OUT');
    assert.equal(r.cashier, null);
    assert.equal(r.merchantStore, null);
    assert.match(r.terminal, /doğrulanmadı/);
    assert.ok(!JSON.stringify(r).includes('SECRET_NEVER_RENDER'));
  }
});

test('scope must match the server-returned context, not attacker local labels', () => {
  const r = describeCashierScope(session, selection, Date.parse('2026-11-28'));
  assert.equal(r.status, 'STORE_SELECTED');
  assert.match(r.cashier, /Örnek Kasiyer/);
  assert.match(r.merchantStore, /Yetkili İşletme \/ Merkez \(STORE-01\)/);
  assert.match(r.role, /Kasiyer/);
  assert.ok(!JSON.stringify(r).includes('YANLIŞ'));
  assert.match(r.terminal, /ödeme kapalı/);
});

test('missing or foreign selection is only an unscoped login', () => {
  for (const selected of [
    null,
    {...selection, merchantId: 'OTHER'},
    {...selection, storeId: 'OTHER'},
  ]) {
    const state = describeCashierScope(session, selected, Date.parse('2026-11-28'));
    assert.equal(state.status, 'STORE_REQUIRED');
    assert.equal(state.cashier, null);
    assert.equal(state.merchantStore, null);
    assert.equal(state.role, null);
  }
});

test('a token exactly at expiry is signed out; owner role is descriptive only', () => {
  assert.equal(describeCashierScope(session, selection, Date.parse(expiry)).status,
    'SIGNED_OUT');
  const ownerSession = {
    ...session,
    context: {...session.context, merchants: [{
      ...session.context.merchants[0], role: 'OWNER',
    }]},
  };
  const view = describeCashierScope(ownerSession, selection, Date.parse('2026-11-28'));
  assert.equal(view.role, 'Rol: İşletme sahibi');
  assert.match(view.headline, /terminal yetkisi doğrulanmadı/);
});
