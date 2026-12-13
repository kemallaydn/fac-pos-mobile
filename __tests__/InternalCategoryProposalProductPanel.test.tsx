import React from 'react';
import {AppState, type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCategoryProposalProductPanel from
  '../src/features/catalog/InternalCategoryProposalProductPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type InternalCategoryProposalProductIdentity, type InternalUnverifiedCategory,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

// React Native's Jest AppState does not start in the foreground by default.
const initialAppState = AppState.currentState;
beforeEach(() => {AppState.currentState = 'active';});
afterEach(() => {AppState.currentState = initialAppState;});

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId = '934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId = 'cc4b5231-5f62-44ea-903d-d1467adf5d35';
const siblingStore = '5642e806-7713-4f49-ad84-1d0fe41a73b5';
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const categoryId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const proposalId = '6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const otherProductId = 'd17b706f-9725-4ce6-a8a4-2549cf1200ce';
const category: InternalUnverifiedCategory = {
  id: categoryId, merchantId, originStoreId: siblingStore,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED',
};
const product: InternalCategoryProposalProductIdentity = {
  proposalId, originStoreId: siblingStore, productId,
  sku: 'SKU-APPLE', description: 'Elma', status: 'PROPOSED_UNVERIFIED',
};
const other: InternalCategoryProposalProductIdentity = {
  ...product, proposalId: '1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec',
  productId: otherProductId, sku: 'SKU-PEAR', description: 'Armut',
};
const page = (products: readonly InternalCategoryProposalProductIdentity[],
  n = 0, hasNext = false) => ({
  merchantId, storeId, categoryId, status: 'PROPOSED_UNVERIFIED' as const,
  page: n, limit: 20, hasNext, products,
});
function session(role:'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR'='OWNER'):
    PosSessionSnapshot {
  return {accessToken: 'TOKEN_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [{id: merchantId, name: 'Market', role,
      stores: [{id: storeId, name: 'Merkez', code: '01'}]}]}};
}
function client(read:jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalCategoryProposalProducts: read,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial:PosSessionSnapshot=session(),
    scheme:'light'|'dark'='light') {
  let tree!:ReactTestRenderer.ReactTestRenderer;
  const el=(s:PosSessionSnapshot,selected=category,store=storeId,
    baseUrl='https://pos.example.test')=>(
    <InternalCategoryProposalProductPanel palette={getPosPalette(scheme)}
      baseUrl={baseUrl} session={s} merchantId={merchantId}
      storeId={store} category={selected}/>
  );
  act(()=>{tree=ReactTestRenderer.create(el(initial));});
  const nodes=(id:string)=>tree.root.findAllByProps({testID:id});
  const button=(id:string)=>nodes(id)
    .find(x=>typeof x.props.onPress==='function')!;
  return {tree,nodes,button,
    refresh:async()=>{await act(async()=>{
      button('internal-category-proposal-products-refresh').props.onPress();
    });},
    update:(s:PosSessionSnapshot,selected=category,store=storeId,
      baseUrl='https://pos.example.test')=>
      act(()=>tree.update(el(s,selected,store,baseUrl))),
    close:()=>act(()=>tree.unmount())};
}

test.each(['light','dark'] as const)(
  '%s manager manual category proposal product preview has zero sale authorization',
  async scheme=>{
    const read=jest.fn().mockResolvedValue(page([product,other]));client(read);
    const view=render(session('MANAGER'),scheme);
    try {
      expect(view.nodes('internal-category-proposal-products-panel').length)
        .toBeGreaterThan(0);
      expect(read).not.toHaveBeenCalled();
      await view.refresh();
      expect(read).toHaveBeenCalledTimes(1);
      expect(read).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,categoryId,page:0,limit:20,
      });
      expect(view.nodes('internal-category-proposal-products-item-'+productId).length)
        .toBeGreaterThan(0);
      expect(view.nodes('internal-category-proposal-products-item-'+otherProductId).length)
        .toBeGreaterThan(0);
      const ui=JSON.stringify(view.tree.toJSON());
      expect(ui).toContain('ONAYSIZ');
      expect(ui).toContain('Elma');
      expect(ui).toContain('Satışa eklenmez');
      expect(ui).not.toMatch(/Fiyat: [0-9]|Ödenecek: [0-9]|Ödeme tamamlandı/);
    } finally {view.close();}
  });

test('CASHIER, AUDITOR, foreign store, forged/approved category and expired bearer denied',()=>{
  const read=jest.fn();client(read);
  const view=render();
  try {
    view.update(session('CASHIER'));
    expect(view.nodes('internal-category-proposal-products-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-category-proposal-products-panel')).toHaveLength(0);
    view.update(session(),category,siblingStore);
    expect(view.nodes('internal-category-proposal-products-panel')).toHaveLength(0);
    view.update(session(),{...category,merchantId:storeId});
    expect(view.nodes('internal-category-proposal-products-panel')).toHaveLength(0);
    view.update(session(),{...category,status:'APPROVED' as 'PROPOSED_UNVERIFIED'});
    expect(view.nodes('internal-category-proposal-products-panel')).toHaveLength(0);
    view.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-category-proposal-products-panel')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
  }finally{view.close();}
});

test('rapid duplicate press calls GET once and old bearer A-B-A returns no rows',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const original=session(),view=render(original);
  try {
    const old=view.button('internal-category-proposal-products-refresh')
      .props.onPress as ()=>void;
    act(()=>{old();old();old();});
    expect(read).toHaveBeenCalledTimes(1);
    view.update({...original,accessToken:'TOKEN_B'});
    view.update(original);
    await act(async()=>{finish(page([product]));await pending;});
    expect(view.nodes('internal-category-proposal-products-item-'+productId))
      .toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(1);
    act(()=>old());
    expect(read).toHaveBeenCalledTimes(1);
  }finally{view.close();}
});

test('category and base URL change cancels earlier response and does not issue GET',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const view=render();
  try {
    act(()=>view.button('internal-category-proposal-products-refresh').props.onPress());
    const changed={...category,id:'1965a3c3-976b-4bb8-9393-55a277945841'};
    view.update(session(),changed,storeId,'https://other.example.test');
    await act(async()=>{finish(page([product]));await pending;});
    expect(view.nodes('internal-category-proposal-products-item-'+productId))
      .toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(1);
  }finally{view.close();}
});

test('403, feature-off, offline and foreign response clear prior unverified identities',async()=>{
  const read=jest.fn()
    .mockResolvedValueOnce(page([product]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockResolvedValueOnce(page([product]))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR',404))
    .mockResolvedValueOnce(page([product]))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce({...page([product]),categoryId:productId});
  client(read);const view=render();
  try {
    for(let i=0;i<3;i++){
      await view.refresh();
      expect(view.nodes('internal-category-proposal-products-item-'+productId).length)
        .toBeGreaterThan(0);
      await view.refresh();
      expect(view.nodes('internal-category-proposal-products-item-'+productId))
        .toHaveLength(0);
      expect(view.nodes('internal-category-proposal-products-notice').length)
        .toBeGreaterThan(0);
    }
    await view.refresh();
    expect(view.nodes('internal-category-proposal-products-item-'+productId))
      .toHaveLength(0);
    expect(JSON.stringify(view.tree.toJSON())).toContain('doğrulanamadı');
  }finally{view.close();}
});

test('duplicate product across pages fails closed and clears entire history',async()=>{
  const firstPage:InternalCategoryProposalProductIdentity[]=Array.from(
    {length:20},(_,i)=>({
      ...product,
      productId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000001',
      proposalId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000002',
    }));
  const read=jest.fn().mockResolvedValueOnce(page(firstPage,0,true))
    .mockResolvedValueOnce(page([{...other,productId:firstPage[0].productId}],1,false));
  client(read);const view=render();
  try {
    await view.refresh();
    expect(view.nodes('internal-category-proposal-products-more').length)
      .toBeGreaterThan(0);
    await act(async()=>{
      view.button('internal-category-proposal-products-more').props.onPress();
    });
    expect(read).toHaveBeenCalledTimes(2);
    expect(view.nodes('internal-category-proposal-products-item-'+firstPage[0].productId))
      .toHaveLength(0);
    expect(JSON.stringify(view.tree.toJSON())).toContain('doğrulanamadı');
  }finally{view.close();}
});

test('unmount during deferred GET cannot rehydrate a stale product list',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const view=render();
  act(()=>view.button('internal-category-proposal-products-refresh').props.onPress());
  view.close();
  await act(async()=>{finish(page([product]));await pending;});
  expect(read).toHaveBeenCalledTimes(1);
});

test.each(['light','dark'] as const)(
  '%s local category product filter preserves manual pages and exact Turkish search', async scheme => {
    const initialRows = Array.from({length:20}, (_,i) => ({
      ...product,
      productId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000001',
      proposalId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000002',
      description:i===0?'İncir':'Elma '+i,
      sku:i===0?'SKU-FIG':'SKU-'+i,
    }));
    const second = {...other,description:'İncir reçeli',sku:'SKU-JAM'};
    const read=jest.fn().mockResolvedValueOnce(page(initialRows,0,true))
      .mockResolvedValueOnce(page([second],1,false))
      .mockResolvedValueOnce(page([product]));
    client(read);
    const view=render(session('MANAGER'),scheme);
    const input=()=>view.tree.root.findByProps({testID:'internal-category-proposal-products-filter'});
    const edit=(text:string)=>act(()=>input().props.onChangeText(text));
    try {
      expect(view.nodes('internal-category-proposal-products-filter')).toHaveLength(0);
      await view.refresh();
      const staleEdit=input().props.onChangeText;
      edit('incir');
      expect(view.nodes('internal-category-proposal-products-item-'+initialRows[0].productId).length)
        .toBeGreaterThan(0);
      expect(view.nodes('internal-category-proposal-products-item-'+initialRows[1].productId))
        .toHaveLength(0);
      expect(JSON.stringify(view.tree.toJSON())).toContain('1 / 20 yüklenen ürün');
      edit('sku-fig');
      expect(view.nodes('internal-category-proposal-products-item-'+initialRows[0].productId).length)
        .toBeGreaterThan(0);
      edit('reçel');
      expect(view.nodes('internal-category-proposal-products-no-match').length).toBeGreaterThan(0);
      expect(view.nodes('internal-category-proposal-products-empty')).toHaveLength(0);
      expect(read).toHaveBeenCalledTimes(1);
      expect(view.nodes('internal-category-proposal-products-more').length).toBeGreaterThan(0);
      await act(async()=>{view.button('internal-category-proposal-products-more').props.onPress();});
      expect(input().props.value).toBe('reçel');
      expect(view.nodes('internal-category-proposal-products-item-'+second.productId).length)
        .toBeGreaterThan(0);
      expect(JSON.stringify(view.tree.toJSON())).toContain('1 / 21 yüklenen ürün');
      act(()=>staleEdit('Elma'));
      expect(input().props.value).toBe('reçel');
      edit('bad\u0080');
      expect(view.nodes('internal-category-proposal-products-invalid-filter').length).toBeGreaterThan(0);
      expect(view.nodes('internal-category-proposal-products-item-'+second.productId)).toHaveLength(0);
      edit('bad\ud800');
      expect(view.nodes('internal-category-proposal-products-invalid-filter').length).toBeGreaterThan(0);
      edit('');
      expect(JSON.stringify(view.tree.toJSON())).toContain('21 / 21 yüklenen ürün');
      expect(read).toHaveBeenCalledTimes(2);
      await view.refresh();
      expect(input().props.value).toBe('');
      expect(JSON.stringify(view.tree.toJSON())).toContain('1 / 1 yüklenen ürün');
      expect(read).toHaveBeenCalledTimes(3);
    } finally {view.close();}
  },
);

test('filter and retained edit are revoked on read failure and category scope change',async()=>{
  const read=jest.fn().mockResolvedValueOnce(page([product]))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce(page([product]));
  client(read);
  const original=session(),view=render(original);
  const input=()=>view.tree.root.findByProps({testID:'internal-category-proposal-products-filter'});
  try {
    await view.refresh();
    const old=input().props.onChangeText;
    act(()=>old('Elma'));
    await view.refresh();
    expect(view.nodes('internal-category-proposal-products-filter')).toHaveLength(0);
    expect(view.nodes('internal-category-proposal-products-notice').length).toBeGreaterThan(0);
    await view.refresh();
    expect(input().props.value).toBe('');
    act(()=>old('Elma'));
    expect(input().props.value).toBe('');
    const currentEdit=input().props.onChangeText;
    const next={...category,id:'1965a3c3-976b-4bb8-9393-55a277945841'};
    view.update(original,next);
    view.update(original,category);
    act(()=>currentEdit('Elma'));
    expect(view.nodes('internal-category-proposal-products-filter')).toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(3);
  } finally {view.close();}
});


test('inactive native state rejects category reads before the listener and retires late results', async()=>{
  const originalState=AppState.currentState;
  let change!:(state:AppStateStatus)=>void;
  const subscription=jest.spyOn(AppState,'addEventListener').mockImplementation((_type,listener)=>{
    change=listener;
    return {remove:jest.fn()} as ReturnType<typeof AppState.addEventListener>;
  });
  AppState.currentState='active';
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(resolve=>{finish=resolve;});
  const read=jest.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(page([product]));
  client(read);
  const v=render();
  const refresh=()=>v.button('internal-category-proposal-products-refresh').props.onPress;
  const rows=()=>v.nodes('internal-category-proposal-products-item-'+productId);
  try{
    const initial=refresh();
    AppState.currentState='background';
    act(()=>initial());
    expect(read).not.toHaveBeenCalled();
    AppState.currentState='active';
    act(()=>refresh()());
    expect(read).toHaveBeenCalledTimes(1);
    AppState.currentState='inactive';
    act(()=>change('inactive'));
    const inactive=refresh();
    act(()=>inactive());
    expect(read).toHaveBeenCalledTimes(1);
    AppState.currentState='active';
    act(()=>change('active'));
    await act(async()=>{finish(page([product]));await pending;});
    expect(rows()).toHaveLength(0);
    await v.refresh();
    expect(read).toHaveBeenCalledTimes(2);
    expect(rows().length).toBeGreaterThan(0);
  }finally{
    v.close();
    AppState.currentState=originalState;
    subscription.mockRestore();
  }
});
