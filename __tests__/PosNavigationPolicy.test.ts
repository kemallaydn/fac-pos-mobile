import type {PosMerchantRole} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';
import {resolveVisiblePosRoute, visiblePosRoutes} from '../src/app/navigation/posNavigationPolicy';

const now = Date.parse('2026-11-29T12:00:00Z');
const userId = 'c1d0dd0f-c2b5-4149-b522-85c1fa5ac75a';
const merchantId = '767bb6d6-d200-4b55-ad56-9be84ab8ef1d';
const storeId = '370e5b29-3899-4244-be1c-6222e0d2d5d3';
const all = ['home', 'operations', 'price-lookup', 'settings'];
const safe = ['home', 'settings'];

function session(role: PosMerchantRole): PosSessionSnapshot {
  return {
    accessToken: 'SECRET_IN_MEMORY_ONLY',
    accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Operator'},
    context: {userId, merchants: [{
      id: merchantId, name: 'Canonical Merchant', role,
      stores: [{id: storeId, name: 'Canonical Store', code: '01'}],
    }]},
  };
}

const selected: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Forged', storeName: 'Forged',
};

test('signed-out operators retain the original *nonfinancial* onboarding previews', () => {
  expect(visiblePosRoutes(null, null, now)).toEqual(all);
  expect(visiblePosRoutes(null, selected, now)).toEqual(all);
});

test('signed-in operator without an authorized store only sees Home and Settings', () => {
  for (const role of ['CASHIER', 'MANAGER', 'OWNER', 'AUDITOR'] as const) {
    expect(visiblePosRoutes(session(role), null, now)).toEqual(safe);
  }
});

test.each(['CASHIER', 'MANAGER', 'OWNER'] as const)(
  'a verified %s store can see existing unpriced local cashier previews',
  role => {
    const available = visiblePosRoutes(session(role), selected, now);
    expect(available).toEqual(all);
    expect(resolveVisiblePosRoute('operations', available)).toBe('operations');
    expect(resolveVisiblePosRoute('price-lookup', available)).toBe('price-lookup');
  },
);

test('AUDITOR only sees nonoperational routes and an already-open Kasa is demoted', () => {
  const visible = visiblePosRoutes(session('AUDITOR'), selected, now);
  expect(visible).toEqual(safe);
  expect(resolveVisiblePosRoute('operations', visible)).toBe('home');
  expect(resolveVisiblePosRoute('price-lookup', visible)).toBe('home');
  expect(resolveVisiblePosRoute('settings', visible)).toBe('settings');
});

test('expired, mismatched user, foreign store and missing merchant fail closed', () => {
  const valid = session('OWNER');
  const invalidSelections = [
    {...selected, storeId: 'different-store'},
    {...selected, merchantId: 'different-merchant'},
  ];
  for (const selection of invalidSelections) {
    expect(visiblePosRoutes(valid, selection, now)).toEqual(safe);
  }
  const expired: PosSessionSnapshot = {
    ...valid, accessTokenExpiresAt: '2026-11-29T11:59:59Z',
  };
  const wrongUser: PosSessionSnapshot = {
    ...valid, context: {...valid.context, userId: 'foreign-user'},
  };
  const malformed: PosSessionSnapshot = {
    ...valid, accessTokenExpiresAt: 'NOT_A_DATE',
  };
  for (const candidate of [expired, wrongUser, malformed]) {
    expect(visiblePosRoutes(candidate, selected, now)).toEqual(safe);
  }
});

test('unrecognized runtime role is never assumed to be a cashier', () => {
  const existing = session('OWNER');
  const corrupted = {...existing, context: {...existing.context, merchants: [
    {...existing.context.merchants[0], role: 'UNKNOWN' as PosMerchantRole},
  ]}};
  expect(visiblePosRoutes(corrupted, selected, now)).toEqual(safe);
});


test.each(['', '  ', 'broken\r\nheader'])(
  'malformed bearer immediately demotes a previously available cashier route', accessToken => {
    const valid = session('OWNER');
    expect(visiblePosRoutes(valid, selected, now)).toEqual(all);
    const routes = visiblePosRoutes({...valid, accessToken}, selected, now);
    expect(routes).toEqual(safe);
    expect(resolveVisiblePosRoute('operations', routes)).toBe('home');
    expect(resolveVisiblePosRoute('price-lookup', routes)).toBe('home');
  },
);
