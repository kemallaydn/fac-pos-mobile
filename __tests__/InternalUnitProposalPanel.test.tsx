import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalUnitProposalPanel from '../src/features/catalog/InternalUnitProposalPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedUnitProposal,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const unitId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const row: InternalUnverifiedUnitProposal = {
  id: unitId, merchantId,
  originStoreId: 'cda82713-dee4-45a5-802c-ab397a1e5fcf',
  unitCode: 'KG', dimension: 'MASS', proposedFractionalDigits: 3,
  status: 'PROPOSED_UNVERIFIED',
};
const page = (units: readonly InternalUnverifiedUnitProposal[],
  n=0, hasNext=false) => ({merchantId, storeId, page: n,
  limit: 20, hasNext, units});
function session(role: 'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR' = 'OWNER'):
    PosSessionSnapshot {
  return {
    accessToken: 'TOKEN_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [{
      id: merchantId, name: 'Market', role,
      stores: [{id: storeId, name: 'Merkez', code: '01'}],
    }]},
  };
}
function setClient(listInternalUnitProposals: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalUnitProposals,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial: PosSessionSnapshot = session()) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId) => (
    <InternalUnitProposalPanel palette={getPosPalette('light')}
      baseUrl="https://pos.example.test" session={s}
      merchantId={merchantId} storeId={store}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const nodes = (id: string) => renderer.root.findAllByProps({testID: id});
  const button = (id: string) => nodes(id)
    .find(x => typeof x.props.onPress === 'function')!;
  return {renderer, nodes, button,
    update: (s: PosSessionSnapshot, store = storeId) =>
      act(() => renderer.update(element(s, store))),
    close: () => act(() => renderer.unmount())};
}

test('OWNER manually reads merchant-wide UNVERIFIED units without sale or scale claim', async () => {
  const fetchUnits = jest.fn().mockResolvedValue(page([row]));
  setClient(fetchUnits);
  const view = render();
  try {
    expect(fetchUnits).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-unit-proposals-refresh').props.onPress();});
    expect(fetchUnits).toHaveBeenCalledTimes(1);
    expect(fetchUnits).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, page: 0, limit: 20,
    });
    expect(view.nodes('internal-unit-proposal-item-' + unitId).length).toBeGreaterThan(0);
    const text = JSON.stringify(view.renderer.toJSON());
    expect(text).toContain('ONAYSIZ');
    expect(text).toContain('KG');
    expect(text).toContain('MASS');
    expect(text).toContain('Birim onayı yok');
    expect(text).not.toMatch(/Onaylı birim|Satılabilir stok: [0-9]|Fiyat: [0-9]/);
  } finally {view.close();}
});

test('MANAGER can read; cashier, auditor, different store and expired login cannot', () => {
  const read = jest.fn(); setClient(read);
  const view = render(session('MANAGER'));
  try {
    expect(view.nodes('internal-unit-proposals-panel').length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.nodes('internal-unit-proposals-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-unit-proposals-panel')).toHaveLength(0);
    view.update(session('MANAGER'), '5642e806-7713-4f49-ad84-1d0fe41a73b5');
    expect(view.nodes('internal-unit-proposals-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-unit-proposals-panel')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('immediate duplicate button presses issue only one GET', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const read = jest.fn().mockReturnValue(pending); setClient(read);
  const view = render();
  try {
    const press = view.button('internal-unit-proposals-refresh')
      .props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => {resolve(page([row])); await pending;});
    expect(view.nodes('internal-unit-proposal-item-' + unitId).length)
      .toBeGreaterThan(0);
  } finally {view.close();}
});

test('old token A-B-A late response cannot become new account unit evidence', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  setClient(jest.fn().mockReturnValue(pending));
  const original = session();
  const view = render(original);
  try {
    act(() => {view.button('internal-unit-proposals-refresh').props.onPress();});
    view.update({...original, accessToken: 'TOKEN_B'});
    view.update(original);
    await act(async () => {resolve(page([row])); await pending;});
    expect(view.nodes('internal-unit-proposal-item-' + unitId)).toHaveLength(0);
  } finally {view.close();}
});

test('in-place token mutation invalidates a delayed unit proposal page', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  setClient(jest.fn().mockReturnValue(pending));
  const live = session() as PosSessionSnapshot & {accessToken: string};
  const view = render(live);
  try {
    act(() => {view.button('internal-unit-proposals-refresh').props.onPress();});
    live.accessToken = 'REVOKED';
    await act(async () => {resolve(page([row])); await pending;});
    expect(view.nodes('internal-unit-proposal-item-' + unitId)).toHaveLength(0);
  } finally {view.close();}
});

test('403, feature OFF and malformed merchant scope clear previous unit data', async () => {
  const read = jest.fn().mockResolvedValueOnce(page([row]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 404))
    .mockResolvedValueOnce(page([{...row, merchantId: storeId}]));
  setClient(read);
  const view = render();
  try {
    await act(async () => {view.button('internal-unit-proposals-refresh').props.onPress();});
    expect(view.nodes('internal-unit-proposal-item-' + unitId).length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-unit-proposals-refresh').props.onPress();});
    expect(view.nodes('internal-unit-proposal-item-' + unitId)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    await act(async () => {view.button('internal-unit-proposals-refresh').props.onPress();});
    expect(JSON.stringify(view.renderer.toJSON())).toContain('kapalı');
    await act(async () => {view.button('internal-unit-proposals-refresh').props.onPress();});
    expect(view.nodes('internal-unit-proposal-item-' + unitId)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});

test('repeated unit code in next page clears untrusted merged list', async () => {
  const first: InternalUnverifiedUnitProposal[] =
    Array.from({length: 20}, (_, i) => ({
      ...row, id: String(i+1).padStart(8, '0') + '-0000-4000-8000-000000000001',
      unitCode: 'UNIT_' + i,
    }));
  const extra = {...row, unitCode: first[0].unitCode};
  const read = jest.fn().mockResolvedValueOnce(page(first, 0, true))
    .mockResolvedValueOnce(page([extra], 1, false));
  setClient(read);
  const view = render();
  try {
    await act(async () => {view.button('internal-unit-proposals-refresh').props.onPress();});
    expect(view.nodes('internal-unit-proposals-more').length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-unit-proposals-more').props.onPress();});
    expect(view.nodes('internal-unit-proposal-item-' + first[0].id)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});
