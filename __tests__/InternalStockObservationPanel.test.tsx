import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalStockObservationPanel from '../src/features/catalog/InternalStockObservationPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedStockObservation,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const observationId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const item: InternalUnverifiedStockObservation = {
  id: observationId, merchantId, storeId,
  productId: 'a5643907-0e37-48e1-8ab9-292ee0c5aa81',
  unitProposalId: '0b1a58e2-af24-49ef-b802-aa35ece0301e',
  quantityAtoms: 1000000000000, status: 'PROPOSED_UNVERIFIED',
};
const page = (observations: readonly InternalUnverifiedStockObservation[], n=0,
  hasNext=false) => ({merchantId, storeId, page: n, limit: 20,
  hasNext, observations});
function session(role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR' = 'OWNER'):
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
function setClient(read: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalStockObservations: read,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial: PosSessionSnapshot = session()) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId) => (
    <InternalStockObservationPanel palette={getPosPalette('light')}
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

test('OWNER manually reads only UNVERIFIED observations; never a stock balance', async () => {
  const read = jest.fn().mockResolvedValue(page([item]));
  setClient(read);
  const view = render();
  try {
    expect(read).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-stock-observations-refresh').props.onPress();});
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, page: 0, limit: 20,
    });
    expect(view.nodes('internal-stock-observation-item-' + observationId)
      .length).toBeGreaterThan(0);
    const ui = JSON.stringify(view.renderer.toJSON());
    expect(ui).toContain('ONAYSIZ');
    expect(ui).toContain('STOK BAKİYESİ DEĞİL');
    expect(ui).toContain('1000000000000');
    expect(ui).not.toMatch(/Satılabilir stok: [0-9]|Güncel stok: [0-9]|Fiyat: [0-9]/);
  } finally {view.close();}
});

test('MANAGER sees the preview, cashier/auditor/foreign store/expired bearer cannot', () => {
  const read = jest.fn(); setClient(read);
  const view = render(session('MANAGER'));
  try {
    expect(view.nodes('internal-stock-observations-panel').length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.nodes('internal-stock-observations-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-stock-observations-panel')).toHaveLength(0);
    view.update(session('MANAGER'), '5642e806-7713-4f49-ad84-1d0fe41a73b5');
    expect(view.nodes('internal-stock-observations-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-stock-observations-panel')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('retained refresh callback cannot issue duplicate in-flight reads', async () => {
  let finish!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {finish = r;});
  const read = jest.fn().mockReturnValue(pending);
  setClient(read);
  const view = render();
  try {
    const press = view.button('internal-stock-observations-refresh')
      .props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => {finish(page([item])); await pending;});
    expect(view.nodes('internal-stock-observation-item-' + observationId)
      .length).toBeGreaterThan(0);
  } finally {view.close();}
});

test('A→B→A token switch cannot show a late observation from old token', async () => {
  let finish!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {finish = r;});
  const read = jest.fn().mockReturnValue(pending); setClient(read);
  const initial = session(), view = render(initial);
  try {
    act(() => {view.button('internal-stock-observations-refresh').props.onPress();});
    view.update({...initial, accessToken: 'TOKEN_B'});
    view.update(initial);
    await act(async () => {finish(page([item])); await pending;});
    expect(view.nodes('internal-stock-observation-item-' + observationId))
      .toHaveLength(0);
  } finally {view.close();}
});

test('in-place bearer mutation revokes a delayed response without rendering it', async () => {
  let finish!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {finish = r;});
  setClient(jest.fn().mockReturnValue(pending));
  const live = session() as PosSessionSnapshot & {accessToken: string};
  const view = render(live);
  try {
    act(() => {view.button('internal-stock-observations-refresh').props.onPress();});
    live.accessToken = 'REVOKED';
    await act(async () => {finish(page([item])); await pending;});
    expect(view.nodes('internal-stock-observation-item-' + observationId))
      .toHaveLength(0);
  } finally {view.close();}
});

test('403/404 and server-scope mismatch never leave stale stock evidence', async () => {
  const read = jest.fn().mockResolvedValueOnce(page([item]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 404))
    .mockResolvedValueOnce(page([{...item, storeId: merchantId}]));
  setClient(read);
  const view = render();
  try {
    await act(async () => {view.button('internal-stock-observations-refresh').props.onPress();});
    expect(view.nodes('internal-stock-observation-item-' + observationId)
      .length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-stock-observations-refresh').props.onPress();});
    expect(view.nodes('internal-stock-observation-item-' + observationId)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    await act(async () => {view.button('internal-stock-observations-refresh').props.onPress();});
    expect(JSON.stringify(view.renderer.toJSON())).toContain('kapalı');
    await act(async () => {view.button('internal-stock-observations-refresh').props.onPress();});
    expect(view.nodes('internal-stock-observation-item-' + observationId)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});

test('cross-page duplicated observation ID clears all untrusted history', async () => {
  const first: InternalUnverifiedStockObservation[] =
    Array.from({length: 20}, (_, i) => ({
      ...item, id: String(i+1).padStart(8,'0') + '-0000-4000-8000-000000000001',
    }));
  const read = jest.fn().mockResolvedValueOnce(page(first, 0, true))
    .mockResolvedValueOnce(page([first[0]], 1, false));
  setClient(read);
  const view = render();
  try {
    await act(async () => {view.button('internal-stock-observations-refresh').props.onPress();});
    expect(view.nodes('internal-stock-observations-more').length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-stock-observations-more').props.onPress();});
    expect(view.nodes('internal-stock-observation-item-' + first[0].id))
      .toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});
