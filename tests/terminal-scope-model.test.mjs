import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveVerifiedTerminalStore, terminalIsEligible,
} from '../src/features/terminal/terminalScopeModel.ts';

const userId = '4201a2b1-9ee9-4908-8e2d-8578289f5440';
const merchantId = '44860dbc-2352-4081-af43-a35e316554fd';
const storeId = '440d3e3f-7769-4928-8386-7c3626600139';
const session = {
  accessToken: 'SECRET_DO_NOT_DISPLAY',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Server İşletme', role: 'CASHIER',
    stores: [{id: storeId, code: 'CENTRAL', name: 'Server Mağaza'}],
  }]},
};
const selection = {
  merchantId, storeId,
  merchantName: 'FORGED', storeName: 'FORGED',
};

test('verified scope uses only authenticated server merchant/store labels', () => {
  const resolved = resolveVerifiedTerminalStore(session, selection,
    Date.parse('2026-11-28T00:00:00Z'));
  assert.deepEqual(resolved, {
    merchantId, storeId,
    merchantName: 'Server İşletme',
    storeName: 'Server Mağaza',
  });
  assert.ok(!JSON.stringify(resolved).includes('FORGED'));
  assert.ok(!JSON.stringify(resolved).includes('SECRET_DO_NOT_DISPLAY'));
});

test('absent, expired, mismatched context or foreign scope fails closed', () => {
  const now = Date.parse('2026-11-28T00:00:00Z');
  const snapshots = [
    [null, selection],
    [session, null],
    [{...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z'}, selection],
    [{...session, context: {...session.context, userId: 'foreign'}}, selection],
    [session, {...selection, merchantId: 'foreign'}],
    [session, {...selection, storeId: 'foreign'}],
  ];
  for (const [auth, scope] of snapshots) {
    assert.equal(resolveVerifiedTerminalStore(auth, scope, now), null);
  }
  assert.equal(resolveVerifiedTerminalStore(session, selection, Date.parse(
    session.accessTokenExpiresAt)), null);
});

test('eligible terminal requires exact ID and code from the server list', () => {
  const terminals = Object.freeze([
    Object.freeze({id: 'id-1', code: 'POS01'}),
    Object.freeze({id: 'id-2', code: 'POS02'}),
  ]);
  assert.equal(terminalIsEligible(terminals[0], terminals), true);
  assert.equal(terminalIsEligible(null, terminals), false);
  assert.equal(terminalIsEligible({id: 'id-1', code: 'POS02'}, terminals), false);
  assert.equal(terminalIsEligible({id: 'id-1', code: 'pos01'}, terminals), false);
  assert.equal(terminalIsEligible({id: 'id-3', code: 'POS01'}, terminals), false);
  assert.equal(terminalIsEligible(terminals[0], []), false);
  assert.equal(terminals.length, 2);
});
