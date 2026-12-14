import React from 'react';
import {AppState} from 'react-native';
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
const originalAppState = AppState.currentState;
beforeEach(() => {
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({remove: jest.fn()} as
    ReturnType<typeof AppState.addEventListener>);
});
afterEach(() => {
  AppState.currentState = originalAppState;
  jest.restoreAllMocks();
});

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
function render(initial: PosSessionSnapshot = session(), scheme: 'light'|'dark' = 'light') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId) => (
    <InternalStockObservationPanel palette={getPosPalette(scheme)}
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

test.each(['light','dark'] as const)(
  '%s consumed refresh and more actions cannot replace a newer observation page', async scheme => {
    const rows = (start: number) => Array.from({length: 20}, (_, i) => ({
      ...item, id: String(start+i).padStart(8,'0') + '-0000-4000-8000-000000000001',
    }));
    const first = rows(1), second = rows(21), last = rows(41).slice(0,1);
    let finish!: (value: ReturnType<typeof page>) => void;
    const pending = new Promise<ReturnType<typeof page>>(resolve => {finish = resolve;});
    const read = jest.fn().mockResolvedValueOnce(page(first,0,true))
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(page(last,2,false))
      .mockResolvedValueOnce(page([item]));
    setClient(read);
    const v = render(session(),scheme);
    const refresh = () => v.button('internal-stock-observations-refresh').props.onPress;
    const more = () => v.button('internal-stock-observations-more').props.onPress;
    const visible = (id: string) => v.nodes('internal-stock-observation-item-'+id).length;
    try {
      const oldRefresh = refresh();
      await act(async () => {oldRefresh();});
      const firstMore = more();
      act(() => {firstMore();firstMore();});
      expect(read).toHaveBeenCalledTimes(2);
      const disabledRefresh = refresh(), disabledMore = more();
      await act(async () => {finish(page(second,1,true));await pending;});
      const secondMore = more();
      await act(async () => {oldRefresh();firstMore();disabledRefresh();disabledMore();});
      expect(read).toHaveBeenCalledTimes(2);
      expect(visible(first[0].id)).toBeGreaterThan(0);
      expect(visible(second[0].id)).toBeGreaterThan(0);
      await act(async () => {secondMore();});
      await act(async () => {secondMore();firstMore();});
      expect(read.mock.calls.map(args => args[0].page)).toEqual([0,1,2]);
      expect(visible(last[0].id)).toBeGreaterThan(0);
      expect(v.nodes('internal-stock-observations-more')).toHaveLength(0);
      await act(async () => {refresh()();});
      expect(read.mock.calls.map(args => args[0].page)).toEqual([0,1,2,0]);
      expect(visible(observationId)).toBeGreaterThan(0);
      expect(visible(first[0].id)).toBe(0);
    } finally {v.close();}
  },
);

test('background state prevents manual and retained stock history reads before the listener fires', async () => {
  const read = jest.fn().mockResolvedValue(page([item]));
  setClient(read);
  const v = render();
  try {
    const refresh = v.button('internal-stock-observations-refresh').props.onPress;
    AppState.currentState = 'background';
    await act(async () => {refresh();});
    expect(read).not.toHaveBeenCalled();
    AppState.currentState = 'active';
    await act(async () => {v.button('internal-stock-observations-refresh').props.onPress();});
    expect(read).toHaveBeenCalledTimes(1);
    expect(v.nodes('internal-stock-observation-item-'+observationId).length).toBeGreaterThan(0);
  } finally {v.close();}
});

const otherUnit = 'a42fdaf2-24b9-4713-bd2d-986052e24f12';
const otherProduct = '59f42cd1-68ae-4200-8f43-4aa10845b091';
const observationRows = (start: number, size: number) =>
  Array.from({length: size}, (_, i): InternalUnverifiedStockObservation => ({
    ...item, id: String(start+i).padStart(8,'0') + '-0000-4000-8000-000000000001',
    productId: i < 3 ? item.productId : otherProduct,
    unitProposalId: i === 2 ? otherUnit : item.unitProposalId,
  }));

test.each(['light','dark'] as const)(
  '%s exact product and unit filter is local, survives pagination and restricts comparison choices',
  async scheme => {
    const first = observationRows(1,20), next = observationRows(21,2);
    // One appended observation matches both dimensions; the other differs in unit.
    const nextPage = [next[0], {...next[1], unitProposalId: otherUnit}];
    let finish!: (value: ReturnType<typeof page>) => void;
    const pending = new Promise<ReturnType<typeof page>>(resolve => {finish=resolve;});
    const read = jest.fn().mockResolvedValueOnce(page(first,0,true))
      .mockReturnValueOnce(pending).mockResolvedValueOnce(page([item]));
    setClient(read);
    const v=render(session(),scheme);
    const refresh=()=>v.button('internal-stock-observations-refresh').props.onPress;
    const more=()=>v.button('internal-stock-observations-more').props.onPress;
    const filter=(id:string)=>v.button('internal-stock-observation-filter-'+id).props.onPress;
    const clear=()=>v.button('internal-stock-observations-clear-filter').props.onPress;
    const visible=(id:string)=>v.nodes('internal-stock-observation-item-'+id).length;
    const choice=(id:string)=>v.nodes('unverified-count-compare-from-'+id).length;
    const count=()=>JSON.stringify(v.nodes('internal-stock-observations-loaded-count')[0].props.children);
    try {
      await act(async()=>{refresh()();});
      expect(count()).toContain('20 / 20 yüklenen gözlem');
      const staleFilter=filter(first[2].id);
      act(()=>filter(first[0].id)());
      expect(read).toHaveBeenCalledTimes(1);
      expect(count()).toContain('2 / 20 yüklenen gözlem');
      expect(visible(first[0].id)).toBeGreaterThan(0);
      expect(visible(first[1].id)).toBeGreaterThan(0);
      expect(visible(first[2].id)).toBe(0);
      expect(visible(first[3].id)).toBe(0);
      expect(choice(first[0].id)).toBeGreaterThan(0);
      expect(choice(first[2].id)).toBe(0);
      act(()=>staleFilter());
      expect(count()).toContain('2 / 20 yüklenen gözlem');
      const oldClear=clear();
      act(()=>more()());
      expect(v.button('internal-stock-observations-clear-filter').props.disabled).toBe(true);
      const disabledClear=clear();
      act(()=>{oldClear();disabledClear();});
      expect(count()).toContain('2 / 20 yüklenen gözlem');
      await act(async()=>{finish(page(nextPage,1,false));await pending;});
      expect(count()).toContain('3 / 22 yüklenen gözlem');
      expect(visible(nextPage[0].id)).toBeGreaterThan(0);
      expect(visible(nextPage[1].id)).toBe(0);
      expect(choice(nextPage[0].id)).toBeGreaterThan(0);
      expect(choice(nextPage[1].id)).toBe(0);
      act(()=>{oldClear();disabledClear();});
      expect(count()).toContain('3 / 22 yüklenen gözlem');
      act(()=>clear()());
      expect(count()).toContain('22 / 22 yüklenen gözlem');
      expect(visible(nextPage[1].id)).toBeGreaterThan(0);
      expect(read.mock.calls.map(args=>args[0].page)).toEqual([0,1]);
      act(()=>filter(first[0].id)());
      await act(async()=>{refresh()();});
      expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
      expect(count()).toContain('1 / 1 yüklenen gözlem');
      expect(read.mock.calls.map(args=>args[0].page)).toEqual([0,1,0]);
    } finally {v.close();}
  },
);

test('failed pagination and scope replacement discard the local observation filter',async()=>{
  const first=observationRows(1,20);
  const read=jest.fn().mockResolvedValueOnce(page(first,0,true))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce(page(first,0,false));
  setClient(read);
  const initial=session(),v=render(initial);
  const refresh=()=>v.button('internal-stock-observations-refresh').props.onPress;
  const filter=()=>v.button('internal-stock-observation-filter-'+first[0].id).props.onPress;
  const active=()=>v.nodes('internal-stock-observations-active-filter').length;
  try{
    await act(async()=>{refresh()();});
    act(()=>filter()());
    expect(active()).toBeGreaterThan(0);
    await act(async()=>{v.button('internal-stock-observations-more').props.onPress();});
    expect(active()).toBe(0);
    expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    expect(v.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    await act(async()=>{refresh()();});
    expect(active()).toBe(0);
    const stale=filter();
    act(()=>stale());
    expect(active()).toBeGreaterThan(0);
    v.update({...initial,accessToken:'TOKEN_B'});
    v.update(initial);
    act(()=>stale());
    expect(active()).toBe(0);
    expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(3);
  }finally{v.close();}
});

test.each(['light','dark'] as const)(
  '%s explicit server query starts at page zero and never mixes filtered and unfiltered rows',
  async scheme => {
    const first = observationRows(1,20);
    const filtered = observationRows(21,20).map(row => ({
      ...row, productId: item.productId, unitProposalId: item.unitProposalId,
    }));
    const last = {...item, id: '00000041-0000-4000-8000-000000000001'};
    let finish!: (value: ReturnType<typeof page>) => void;
    const pending = new Promise<ReturnType<typeof page>>(resolve => {finish=resolve;});
    const read = jest.fn().mockResolvedValueOnce(page(first,0,true))
      .mockReturnValueOnce(pending).mockResolvedValueOnce(page([last],1,false))
      .mockResolvedValueOnce(page(first,0,true));
    setClient(read);
    const v=render(session(),scheme);
    const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
    const visible=(id:string)=>v.nodes('internal-stock-observation-item-'+id).length;
    const count=()=>JSON.stringify(v.nodes('internal-stock-observations-loaded-count')[0].props.children);
    const pair={productId:item.productId,unitProposalId:item.unitProposalId};
    const query={accessToken:'TOKEN_A',merchantId,storeId,page:0,limit:20};
    try {
      await act(async()=>{press('refresh')();});
      const oldMore=press('more');
      act(()=>v.button('internal-stock-observation-filter-'+first[0].id).props.onPress());
      expect(read).toHaveBeenCalledTimes(1);
      const server=press('server-filter');
      act(()=>{server();server();oldMore();});
      expect(read).toHaveBeenCalledTimes(2);
      expect(read).toHaveBeenLastCalledWith({...query,...pair});
      expect(visible(first[0].id)).toBe(0);
      expect(v.nodes('unverified-count-comparison-panel')).toHaveLength(0);
      await act(async()=>{finish(page(filtered,0,true));await pending;});
      expect(count()).toContain('20 / 20 yüklenen gözlem');
      expect(count()).toContain('Sunucu sorgusu');
      expect(visible(filtered[0].id)).toBeGreaterThan(0);
      expect(visible(first[0].id)).toBe(0);
      expect(v.nodes('internal-stock-observations-server-filter')).toHaveLength(0);
      await act(async()=>{server();oldMore();});
      expect(read).toHaveBeenCalledTimes(2);
      await act(async()=>{press('more')();});
      expect(read).toHaveBeenLastCalledWith({...query,...pair,page:1});
      expect(count()).toContain('21 / 21 yüklenen gözlem');
      expect(visible(last.id)).toBeGreaterThan(0);
      const clear=press('clear-filter');
      await act(async()=>{clear();});
      expect(read).toHaveBeenLastCalledWith(query);
      expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
      expect(visible(filtered[0].id)).toBe(0);
      expect(visible(first[0].id)).toBeGreaterThan(0);
      await act(async()=>{clear();});
      expect(read).toHaveBeenCalledTimes(4);
    }finally{v.close();}
  },
);

test('wrong server dimension clears all results; empty filtered response stays query-specific',async()=>{
  const first=observationRows(1,3);
  const read=jest.fn().mockResolvedValueOnce(page(first))
    .mockResolvedValueOnce(page([first[2]]))
    .mockResolvedValueOnce(page(first))
    .mockResolvedValueOnce(page([]));
  setClient(read);
  const v=render();
  const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
  const select=()=>act(()=>v.button('internal-stock-observation-filter-'+first[0].id).props.onPress());
  try {
    await act(async()=>{press('refresh')();});
    select();
    await act(async()=>{press('server-filter')();});
    expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    expect(v.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    expect(JSON.stringify(v.renderer.toJSON())).toContain('doğrulanamadı');
    expect(read).toHaveBeenCalledTimes(2);
    await act(async()=>{press('refresh')();});
    select();
    await act(async()=>{press('server-filter')();});
    expect(JSON.stringify(v.renderer.toJSON())).toContain('Bu sunucu sorgusunda eşleşen gözlem dönmedi.');
    expect(v.nodes('internal-stock-observations-active-filter').length).toBeGreaterThan(0);
    expect(v.nodes('internal-stock-observations-more')).toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(4);
  }finally{v.close();}
});

test('pending server-filtered read cannot survive a session round trip',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(resolve=>{finish=resolve;});
  const read=jest.fn().mockResolvedValueOnce(page([item])).mockReturnValueOnce(pending);
  setClient(read);
  const initial=session(),v=render(initial);
  try{
    await act(async()=>{v.button('internal-stock-observations-refresh').props.onPress();});
    act(()=>v.button('internal-stock-observation-filter-'+item.id).props.onPress());
    const server=v.button('internal-stock-observations-server-filter').props.onPress;
    act(()=>server());
    v.update({...initial,accessToken:'TOKEN_B'});
    v.update(initial);
    await act(async()=>{finish(page([item]));await pending;server();});
    expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(2);
  }finally{v.close();}
});

test.each(['light','dark'] as const)(
  '%s refresh of a server-filtered history restarts the same pair without old pages',
  async scheme => {
    const first=observationRows(1,20);
    const filtered=observationRows(21,20).map(row=>({
      ...row, productId:item.productId, unitProposalId:item.unitProposalId,
    }));
    const last={...item,id:'00000041-0000-4000-8000-000000000001'};
    const replacement={...item,id:'00000042-0000-4000-8000-000000000001'};
    let finish!: (value: ReturnType<typeof page>) => void;
    const pending=new Promise<ReturnType<typeof page>>(resolve=>{finish=resolve;});
    const read=jest.fn().mockResolvedValueOnce(page(first,0,true))
      .mockResolvedValueOnce(page(filtered,0,true))
      .mockResolvedValueOnce(page([last],1,false))
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(page(first,0,true));
    setClient(read);
    const v=render(session(),scheme);
    const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
    const visible=(id:string)=>v.nodes('internal-stock-observation-item-'+id).length;
    const query={accessToken:'TOKEN_A',merchantId,storeId,page:0,limit:20};
    const pair={productId:item.productId,unitProposalId:item.unitProposalId};
    try {
      await act(async()=>{press('refresh')();});
      act(()=>v.button('internal-stock-observation-filter-'+first[0].id).props.onPress());
      await act(async()=>{press('server-filter')();});
      const oldMore=press('more');
      await act(async()=>{oldMore();});
      expect(visible(last.id)).toBeGreaterThan(0);
      expect(v.button('internal-stock-observations-refresh').props.accessibilityLabel)
        .toBe('Aynı ürün ve birim sorgusunu yenile');
      const refresh=press('refresh'),oldClear=press('clear-filter');
      act(()=>{refresh();refresh();oldClear();oldMore();});
      expect(read).toHaveBeenCalledTimes(4);
      expect(read).toHaveBeenLastCalledWith({...query,...pair});
      expect(visible(last.id)).toBe(0);
      expect(visible(filtered[0].id)).toBe(0);
      expect(v.nodes('unverified-count-comparison-panel')).toHaveLength(0);
      const disabledRefresh=press('refresh');
      expect(v.button('internal-stock-observations-refresh').props.disabled).toBe(true);
      await act(async()=>{finish(page([replacement]));await pending;});
      expect(visible(replacement.id)).toBeGreaterThan(0);
      expect(visible(last.id)).toBe(0);
      expect(JSON.stringify(v.renderer.toJSON())).toContain('Sunucu sorgusu');
      await act(async()=>{refresh();disabledRefresh();oldMore();oldClear();});
      expect(read).toHaveBeenCalledTimes(4);
      await act(async()=>{press('clear-filter')();});
      expect(read).toHaveBeenLastCalledWith(query);
      expect(read).toHaveBeenCalledTimes(5);
      expect(visible(first[0].id)).toBeGreaterThan(0);
      expect(visible(replacement.id)).toBe(0);
      expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
    }finally{v.close();}
  },
);

test('empty server query can refresh the same pair but a denied refresh clears evidence',async()=>{
  const read=jest.fn().mockResolvedValueOnce(page([item]))
    .mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([item]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockResolvedValueOnce(page([item]));
  setClient(read);
  const v=render();
  const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
  const query={accessToken:'TOKEN_A',merchantId,storeId,page:0,limit:20};
  const pair={productId:item.productId,unitProposalId:item.unitProposalId};
  try{
    await act(async()=>{press('refresh')();});
    act(()=>v.button('internal-stock-observation-filter-'+item.id).props.onPress());
    await act(async()=>{press('server-filter')();});
    expect(v.nodes('internal-stock-observations-empty').length).toBeGreaterThan(0);
    await act(async()=>{press('refresh')();});
    expect(read).toHaveBeenLastCalledWith({...query,...pair});
    expect(v.nodes('internal-stock-observation-item-'+item.id).length).toBeGreaterThan(0);
    const deniedRefresh=press('refresh');
    await act(async()=>{deniedRefresh();});
    expect(read).toHaveBeenCalledTimes(4);
    expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
    expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    expect(v.nodes('internal-stock-observation-item-'+item.id)).toHaveLength(0);
    expect(JSON.stringify(v.renderer.toJSON())).toContain('yetkin yok');
    await act(async()=>{deniedRefresh();});
    expect(read).toHaveBeenCalledTimes(4);
    await act(async()=>{press('refresh')();});
    expect(read).toHaveBeenLastCalledWith(query);
    expect(read).toHaveBeenCalledTimes(5);
  }finally{v.close();}
});

test.each(['light','dark'] as const)(
  '%s filtered network failure permits only a fresh explicit same-pair retry', async scheme=>{
    const replacement={...item,id:'00000042-0000-4000-8000-000000000001'};
    const read=jest.fn().mockResolvedValueOnce(page([item]))
      .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
      .mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
      .mockResolvedValueOnce(page([replacement]));
    setClient(read);
    const v=render(session(),scheme);
    const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
    const query={accessToken:'TOKEN_A',merchantId,storeId,page:0,limit:20,
      productId:item.productId,unitProposalId:item.unitProposalId};
    try{
      await act(async()=>{press('refresh')();});
      act(()=>v.button('internal-stock-observation-filter-'+item.id).props.onPress());
      await act(async()=>{press('server-filter')();});
      expect(read).toHaveBeenCalledTimes(2);
      expect(read).toHaveBeenLastCalledWith(query);
      expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
      expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
      expect(v.nodes('internal-stock-observation-item-'+item.id)).toHaveLength(0);
      expect(v.nodes('unverified-count-comparison-panel')).toHaveLength(0);
      const retry=press('retry-filter');
      await act(async()=>{retry();retry();});
      expect(read).toHaveBeenCalledTimes(3);
      expect(read).toHaveBeenLastCalledWith(query);
      await act(async()=>{retry();});
      expect(read).toHaveBeenCalledTimes(3);
      await act(async()=>{press('retry-filter')();});
      expect(read).toHaveBeenCalledTimes(4);
      expect(read).toHaveBeenLastCalledWith(query);
      expect(v.nodes('internal-stock-observations-retry-filter')).toHaveLength(0);
      expect(v.nodes('internal-stock-observation-item-'+replacement.id).length).toBeGreaterThan(0);
      expect(v.nodes('internal-stock-observation-item-'+item.id)).toHaveLength(0);
      expect(v.nodes('internal-stock-observations-active-filter').length).toBeGreaterThan(0);
    }finally{v.close();}
  },
);

test('failed filtered next page retries from zero without retaining earlier evidence',async()=>{
  const first=observationRows(1,20).map(row=>({...row,
    productId:item.productId,unitProposalId:item.unitProposalId}));
  const read=jest.fn().mockResolvedValueOnce(page([item]))
    .mockResolvedValueOnce(page(first,0,true))
    .mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
    .mockResolvedValueOnce(page([]));
  setClient(read);
  const v=render();
  const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
  const query={accessToken:'TOKEN_A',merchantId,storeId,page:0,limit:20,
    productId:item.productId,unitProposalId:item.unitProposalId};
  try{
    await act(async()=>{press('refresh')();});
    act(()=>v.button('internal-stock-observation-filter-'+item.id).props.onPress());
    await act(async()=>{press('server-filter')();});
    expect(v.nodes('internal-stock-observation-item-'+first[0].id).length).toBeGreaterThan(0);
    const oldMore=press('more');
    await act(async()=>{oldMore();});
    expect(read).toHaveBeenLastCalledWith({...query,page:1});
    expect(v.nodes('internal-stock-observation-item-'+first[0].id)).toHaveLength(0);
    expect(v.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    await act(async()=>{press('retry-filter')();});
    expect(read).toHaveBeenLastCalledWith(query);
    expect(read).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(v.renderer.toJSON())).toContain('Bu sunucu sorgusunda eşleşen gözlem dönmedi.');
    expect(v.nodes('internal-stock-observations-retry-filter')).toHaveLength(0);
    await act(async()=>{oldMore();});
    expect(read).toHaveBeenCalledTimes(4);
  }finally{v.close();}
});

test.each(['FORBIDDEN','INVALID_RESPONSE','UNAUTHORIZED'] as const)(
  '%s filtered failure never offers a retry intent',async kind=>{
    const read=jest.fn().mockResolvedValueOnce(page([item]))
      .mockRejectedValueOnce(new PosApiFailure(kind));
    setClient(read);
    const v=render();
    try{
      await act(async()=>{v.button('internal-stock-observations-refresh').props.onPress();});
      act(()=>v.button('internal-stock-observation-filter-'+item.id).props.onPress());
      await act(async()=>{v.button('internal-stock-observations-server-filter').props.onPress();});
      expect(read).toHaveBeenCalledTimes(2);
      expect(v.nodes('internal-stock-observations-retry-filter')).toHaveLength(0);
      expect(v.nodes('internal-stock-observations-active-filter')).toHaveLength(0);
      expect(v.nodes('internal-stock-observations-loaded-count')).toHaveLength(0);
    }finally{v.close();}
  },
);

test('retry intent cannot survive session replacement or an unfiltered refresh',async()=>{
  const read=jest.fn().mockResolvedValueOnce(page([item]))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce(page([item]))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce(page([item]));
  setClient(read);
  const initial=session(),v=render(initial);
  const press=(id:string)=>v.button('internal-stock-observations-'+id).props.onPress;
  const select=()=>act(()=>v.button('internal-stock-observation-filter-'+item.id).props.onPress());
  try{
    await act(async()=>{press('refresh')();});
    select();
    await act(async()=>{press('server-filter')();});
    const staleRetry=press('retry-filter');
    AppState.currentState='background';
    await act(async()=>{staleRetry();});
    expect(read).toHaveBeenCalledTimes(2);
    AppState.currentState='active';
    v.update({...initial,accessToken:'TOKEN_B'});
    v.update(initial);
    expect(v.nodes('internal-stock-observations-retry-filter')).toHaveLength(0);
    await act(async()=>{staleRetry();});
    expect(read).toHaveBeenCalledTimes(2);
    await act(async()=>{press('refresh')();});
    select();
    await act(async()=>{press('server-filter')();});
    const retry=press('retry-filter');
    await act(async()=>{press('refresh')();});
    expect(read).toHaveBeenLastCalledWith({accessToken:'TOKEN_A',merchantId,storeId,page:0,limit:20});
    expect(v.nodes('internal-stock-observations-retry-filter')).toHaveLength(0);
    await act(async()=>{retry();});
    expect(read).toHaveBeenCalledTimes(5);
  }finally{v.close();}
});
