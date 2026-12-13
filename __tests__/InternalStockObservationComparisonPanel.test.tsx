import React from 'react';
import {AppState, type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalStockObservationComparisonPanel from
  '../src/features/catalog/InternalStockObservationComparisonPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type InternalUnverifiedStockObservation,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const initialAppState = AppState.currentState;
beforeEach(() => {
  AppState.currentState = 'active';
  // RN's Jest AppState method is already a mock; mockRestore may clear its
  // default implementation. Always install a removable subscription per test.
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({remove: jest.fn()} as
    ReturnType<typeof AppState.addEventListener>);
});
afterEach(() => {
  AppState.currentState = initialAppState;
  jest.restoreAllMocks();
});

const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const unitProposalId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const fromId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const toId = 'c43b0507-52ad-4513-9bf2-e2140b7ba2f4';
const row: InternalUnverifiedStockObservation = {
  id: fromId, merchantId, storeId, productId, unitProposalId,
  quantityAtoms: 30, status: 'PROPOSED_UNVERIFIED',
};
const newer: InternalUnverifiedStockObservation = {
  ...row, id: toId, quantityAtoms: 4,
};
const third: InternalUnverifiedStockObservation = {
  ...row, id: '471bc60b-0afb-4da4-b7ee-89b4246c1e75', quantityAtoms: 15,
};
const compared = {merchantId, storeId, productId, unitProposalId,
  fromId, toId, fromCountAtoms: 30, toCountAtoms: 4,
  deltaCountAtoms: -26, status: 'COMPARISON_ONLY_UNVERIFIED' as const};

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
function setClient(compare: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    compareInternalStockObservations: compare,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(
  initial: PosSessionSnapshot = session(),
  observations: readonly InternalUnverifiedStockObservation[] = [row, newer],
  mode: 'light'|'dark' = 'light',
) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, rows = observations,
    selectedStore = storeId) => (
      <InternalStockObservationComparisonPanel
        palette={getPosPalette(mode)} baseUrl="https://pos.example.test"
        session={s} merchantId={merchantId}
        storeId={selectedStore} observations={rows}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const nodes = (id: string) => renderer.root.findAllByProps({testID: id});
  const button = (id: string) => nodes(id)
    .find(x => typeof x.props.onPress === 'function')!;
  const choose = (kind: 'from'|'to', id: string) => act(() => {
    button('unverified-count-compare-' + kind + '-' + id).props.onPress();
  });
  const submit = async () => {
    await act(async () => {button('unverified-count-compare-submit').props.onPress();});
  };
  return {renderer, nodes, button, choose, submit,
    update: (s: PosSessionSnapshot, rows = observations,
      selectedStore=storeId) => act(() => renderer.update(element(s,rows,selectedStore))),
    close: () => act(() => renderer.unmount()),
  };
}

test.each(['light','dark'] as const)(
  '%s manager compare is manual, unverified and cannot authorize inventory', async mode => {
    const compare = jest.fn().mockResolvedValue(compared);
    setClient(compare);
    const view=render(session('MANAGER'), [row,newer], mode);
    try {
      expect(compare).not.toHaveBeenCalled();
      expect(view.button('unverified-count-compare-submit').props.disabled).toBe(true);
      view.choose('from', fromId);
      view.choose('to', toId);
      expect(compare).not.toHaveBeenCalled();
      await view.submit();
      expect(compare).toHaveBeenCalledTimes(1);
      expect(compare).toHaveBeenCalledWith({
        accessToken: 'TOKEN_A', merchantId, storeId, fromId, toId,
      });
      expect(view.nodes('unverified-count-compare-result').length).toBeGreaterThan(0);
      const ui = JSON.stringify(view.renderer.toJSON());
      expect(ui).toContain('ONAYSIZ FARK: -26 atom');
      expect(ui).toContain('STOK BAKİYESİ DEĞİL');
      expect(ui).not.toMatch(/Satılabilir stok: [0-9]|Satış tamamlandı|Fiyat: [0-9]/);
    } finally {view.close();}
  },
);

test('cashier, auditor, expired bearer or foreign store cannot compare', () => {
  const compare=jest.fn(); setClient(compare);
  const view=render(session('OWNER'));
  try {
    view.update(session('CASHIER'));
    expect(view.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
    expect(view.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    view.update(session('MANAGER'), [row,newer],
      '574afdf2-bc29-4af1-8a94-c2450129bcaf');
    expect(view.nodes('unverified-count-comparison-panel')).toHaveLength(0);
    expect(compare).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('same ID, different product or proposed unit never cause network requests', () => {
  const compare=jest.fn();setClient(compare);
  const rows = [
    row,
    newer,
    {...third, productId:'8c1cce1b-d190-4090-866a-e62040944e5c'},
    {...third, id:'81295bde-8f22-4337-9f2a-c8790cadb4d1',
      unitProposalId:'1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec'},
  ];
  const view=render(session(),rows);
  try {
    view.choose('from', row.id);
    view.choose('to', row.id);
    expect(view.button('unverified-count-compare-submit').props.disabled).toBe(true);
    view.choose('to', rows[2].id);
    expect(view.nodes('unverified-count-compare-incompatible').length).toBeGreaterThan(0);
    expect(view.button('unverified-count-compare-submit').props.disabled).toBe(true);
    view.choose('to', rows[3].id);
    expect(view.button('unverified-count-compare-submit').props.disabled).toBe(true);
    expect(compare).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('wrong response quantity, product or unit never becomes a displayed difference', async () => {
  const compare=jest.fn()
    .mockResolvedValueOnce({...compared,toCountAtoms:9,deltaCountAtoms:-21})
    .mockResolvedValueOnce({...compared,productId:'8c1cce1b-d190-4090-866a-e62040944e5c'})
    .mockResolvedValueOnce({...compared,unitProposalId:'1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec'});
  setClient(compare);
  const view=render();
  try {
    view.choose('from',fromId);view.choose('to',toId);
    for (let i=0; i<3; i++) {
      await view.submit();
      expect(view.nodes('unverified-count-compare-result')).toHaveLength(0);
      expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
    }
  } finally {view.close();}
});

test('old pending result is retired across A to B to A session switching', async () => {
  let resolve!: (v: typeof compared) => void;
  const deferred = new Promise<typeof compared>(r => {resolve=r;});
  const compare=jest.fn().mockReturnValue(deferred);setClient(compare);
  const initial=session(),view=render(initial);
  try {
    view.choose('from',fromId);view.choose('to',toId);
    act(()=>{view.button('unverified-count-compare-submit').props.onPress();});
    view.update({...initial,accessToken:'TOKEN_B'});
    view.update(initial);
    await act(async()=>{resolve(compared);await deferred;});
    expect(view.nodes('unverified-count-compare-result')).toHaveLength(0);
    expect(view.nodes('unverified-count-compare-notice')).toHaveLength(0);
  } finally {view.close();}
});

test('changing selected row rejects stale callbacks and delayed result', async () => {
  let resolve!: (v: typeof compared) => void;
  const deferred=new Promise<typeof compared>(r=>{resolve=r;});
  const compare=jest.fn().mockReturnValue(deferred);setClient(compare);
  const view=render(session(),[row,newer,third]);
  try {
    view.choose('from',fromId);view.choose('to',toId);
    const oldSubmit=view.button('unverified-count-compare-submit').props.onPress as ()=>void;
    act(()=>oldSubmit());
    view.choose('to',third.id);
    act(()=>oldSubmit());
    expect(compare).toHaveBeenCalledTimes(1);
    await act(async()=>{resolve(compared);await deferred;});
    expect(view.nodes('unverified-count-compare-result')).toHaveLength(0);
  } finally {view.close();}
});

test('double press issues one request; expired/off 404 clears prior result', async () => {
  let resolve!: (v: typeof compared) => void;
  const deferred=new Promise<typeof compared>(r=>{resolve=r;});
  const compare=jest.fn().mockReturnValueOnce(deferred)
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR',404))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'));
  setClient(compare);
  const view=render();
  try {
    view.choose('from',fromId);view.choose('to',toId);
    const press=view.button('unverified-count-compare-submit').props.onPress as ()=>void;
    act(()=>{press();press();press();});
    expect(compare).toHaveBeenCalledTimes(1);
    await act(async()=>{resolve(compared);await deferred;});
    expect(view.nodes('unverified-count-compare-result').length).toBeGreaterThan(0);
    await view.submit();
    expect(view.nodes('unverified-count-compare-result')).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('kapalı');
    await view.submit();
    expect(view.nodes('unverified-count-compare-result')).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    expect(compare).toHaveBeenCalledTimes(3);
  } finally {view.close();}
});

test('replacing loaded history clears selection before stale comparison resolves', async () => {
  let resolve!: (v: typeof compared) => void;
  const deferred=new Promise<typeof compared>(r=>{resolve=r;});
  const compare=jest.fn().mockReturnValue(deferred);setClient(compare);
  const view=render();
  try {
    view.choose('from',fromId);view.choose('to',toId);
    act(()=>{view.button('unverified-count-compare-submit').props.onPress();});
    view.update(session(),[row,third]);
    await act(async()=>{resolve(compared);await deferred;});
    expect(view.nodes('unverified-count-compare-result')).toHaveLength(0);
    expect(view.button('unverified-count-compare-submit').props.disabled).toBe(true);
  } finally {view.close();}
});

test('unmount retires a pending comparison without requesting a second action', async () => {
  let resolve!: (v: typeof compared) => void;
  const deferred = new Promise<typeof compared>(r => {resolve=r;});
  const compare = jest.fn().mockReturnValue(deferred);
  setClient(compare);
  const view = render();
  view.choose('from', fromId); view.choose('to', toId);
  act(() => {view.button('unverified-count-compare-submit').props.onPress();});
  expect(compare).toHaveBeenCalledTimes(1);
  view.close();
  await act(async () => {resolve(compared);await deferred;});
  expect(compare).toHaveBeenCalledTimes(1);
});

test.each(['light','dark'] as const)(
  '%s settled comparison consumes its enabled submit while a fresh manual retry remains available',
  async mode => {
    const compare = jest.fn().mockResolvedValueOnce(compared)
      .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
      .mockResolvedValueOnce(compared);
    setClient(compare);
    const v=render(session(), [row,newer], mode);
    const submit=()=>v.button('unverified-count-compare-submit').props.onPress;
    try {
      v.choose('from',fromId);v.choose('to',toId);
      const first=submit();
      await act(async()=>{first();});
      expect(compare).toHaveBeenCalledTimes(1);
      expect(v.nodes('unverified-count-compare-result').length).toBeGreaterThan(0);
      await act(async()=>{first();first();});
      expect(compare).toHaveBeenCalledTimes(1);
      const retry=submit();
      await act(async()=>{retry();});
      expect(compare).toHaveBeenCalledTimes(2);
      expect(v.nodes('unverified-count-compare-result')).toHaveLength(0);
      await act(async()=>{retry();first();});
      expect(compare).toHaveBeenCalledTimes(2);
      await v.submit();
      expect(compare).toHaveBeenCalledTimes(3);
      expect(v.nodes('unverified-count-compare-result').length).toBeGreaterThan(0);
    }finally{v.close();}
  },
);

test('background state blocks compare admission before the listener and retires pending evidence',async()=>{
  let listener!:(state:AppStateStatus)=>void;
  jest.spyOn(AppState,'addEventListener').mockImplementation((_type,callback)=>{
    listener=callback;
    return {remove:jest.fn()} as ReturnType<typeof AppState.addEventListener>;
  });
  let finish!:(v:typeof compared)=>void;
  const deferred=new Promise<typeof compared>(r=>{finish=r;});
  const compare=jest.fn().mockReturnValueOnce(deferred).mockResolvedValueOnce(compared);
  setClient(compare);
  const v=render();
  const submit=()=>v.button('unverified-count-compare-submit').props.onPress;
  try{
    v.choose('from',fromId);v.choose('to',toId);
    const stale=submit();
    AppState.currentState='background';
    await act(async()=>{stale();});
    expect(compare).not.toHaveBeenCalled();
    AppState.currentState='active';
    act(()=>submit()());
    expect(compare).toHaveBeenCalledTimes(1);
    AppState.currentState='inactive';
    act(()=>listener('inactive'));
    expect(v.button('unverified-count-compare-submit').props.disabled).toBe(true);
    AppState.currentState='active';
    act(()=>listener('active'));
    await act(async()=>{finish(compared);await deferred;});
    expect(v.nodes('unverified-count-compare-result')).toHaveLength(0);
    v.choose('from',fromId);v.choose('to',toId);
    act(()=>stale());
    expect(compare).toHaveBeenCalledTimes(1);
    await v.submit();
    expect(compare).toHaveBeenCalledTimes(2);
    expect(v.nodes('unverified-count-compare-result').length).toBeGreaterThan(0);
  }finally{v.close();}
});

test('comparison presentation rejects a contradictory signed delta, including fractional evidence',async()=>{
  const compare=jest.fn()
    .mockResolvedValueOnce({...compared,deltaCountAtoms:26})
    .mockResolvedValueOnce({...compared,deltaCountAtoms:-26.5})
    .mockResolvedValueOnce(compared);
  setClient(compare);
  const v=render();
  try{
    v.choose('from',fromId);v.choose('to',toId);
    for(let i=0;i<2;i++){
      await v.submit();
      expect(v.nodes('unverified-count-compare-result')).toHaveLength(0);
      expect(JSON.stringify(v.renderer.toJSON())).toContain('doğrulanamadı');
    }
    await v.submit();
    expect(compare).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(v.renderer.toJSON())).toContain('ONAYSIZ FARK: -26 atom');
  }finally{v.close();}
});

test('invalid loaded observation quantities cannot be compared',()=>{
  const compare=jest.fn();setClient(compare);
  const v=render(session(),[row,{...newer,quantityAtoms:1000000000001}]);
  try{
    v.choose('from',fromId);v.choose('to',toId);
    expect(v.button('unverified-count-compare-submit').props.disabled).toBe(true);
    act(()=>v.button('unverified-count-compare-submit').props.onPress());
    expect(compare).not.toHaveBeenCalled();
  }finally{v.close();}
});
