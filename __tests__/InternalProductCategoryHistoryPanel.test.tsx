import React from 'react';
import {AppState, type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalProductCategoryHistoryPanel from
  '../src/features/catalog/InternalProductCategoryHistoryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type InternalProductCategoryProposalReceipt,
  type InternalUnverifiedCategory,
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
const merchantId='934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId='cc4b5231-5f62-44ea-903d-d1467adf5d35';
const originStoreId='5642e806-7713-4f49-ad84-1d0fe41a73b5';
const userId='1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const productId='a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const otherProductId='d17b706f-9725-4ce6-a8a4-2549cf1200ce';
const categoryId='0b1a58e2-af24-49ef-b802-aa35ece0301e';
const secondCategoryId='1965a3c3-976b-4bb8-9393-55a277945841';
const firstId='6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const secondId='1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const first:InternalProductCategoryProposalReceipt={
  id:firstId,merchantId,originStoreId,productId,
  categoryId,status:'PROPOSED_UNVERIFIED',
};
const second:InternalProductCategoryProposalReceipt={
  ...first,id:secondId,originStoreId:storeId,categoryId:secondCategoryId,
};
const categories:InternalUnverifiedCategory[]=[
  {id:categoryId,merchantId,originStoreId:storeId,
    code:'FOOD',displayName:'Gıda',status:'PROPOSED_UNVERIFIED'},
  {id:secondCategoryId,merchantId,originStoreId:storeId,
    code:'DRINKS',displayName:'İçecek',status:'PROPOSED_UNVERIFIED'},
];
const page=(rows:readonly InternalProductCategoryProposalReceipt[],
  n=0,hasNext=false)=>({
    merchantId,storeId,productId,page:n,limit:20,
    hasNext,assignments:rows,
  });
function session(role:'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR'='OWNER'):
    PosSessionSnapshot {
  return {
    accessToken:'TOKEN_A',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
    user:{id:userId,displayName:'Yönetici'},
    context:{userId,merchants:[{id:merchantId,name:'Market',role,
      stores:[{id:storeId,code:'01',name:'Merkez'}]}]},
  };
}
function client(read:jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProductCategoryProposalHistory:read,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial=session(),scheme:'light'|'dark'='light') {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const element=(s:PosSessionSnapshot,store=storeId,product=productId,
      baseUrl='https://pos.example.test',proposals=categories)=>(
    <InternalProductCategoryHistoryPanel
      palette={getPosPalette(scheme)} baseUrl={baseUrl}
      session={s} merchantId={merchantId} storeId={store}
      productId={product} categories={proposals}/>
  );
  act(()=>{renderer=ReactTestRenderer.create(element(initial));});
  const nodes=(id:string)=>renderer.root.findAllByProps({testID:id});
  const button=(id:string)=>nodes(id).find(x=>typeof x.props.onPress==='function')!;
  const refresh=async()=>{await act(async()=>{
    button('internal-product-category-history-refresh').props.onPress();
  });};
  return {renderer,nodes,button,refresh,
    update:(s:PosSessionSnapshot,store=storeId,product=productId,
      baseUrl='https://pos.example.test',proposals=categories)=>
        act(()=>renderer.update(element(s,store,product,baseUrl,proposals))),
    dispose:()=>act(()=>renderer.unmount())};
}
test.each(['light','dark'] as const)(
  '%s privileged manual GET navigates ONLY loaded unverified category links',
  async scheme=>{
    const read=jest.fn().mockResolvedValue(page([first,second]));client(read);
    const v=render(session('MANAGER'),scheme);
    try {
      expect(read).not.toHaveBeenCalled();
      await v.refresh();
      expect(read).toHaveBeenCalledTimes(1);
      expect(read).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,productId,page:0,limit:20,
      });
      expect(v.nodes('internal-product-category-history-item-'+firstId).length)
        .toBeGreaterThan(0);
      expect(v.nodes('internal-product-category-history-item-'+secondId).length)
        .toBeGreaterThan(0);
      act(()=>v.button('internal-product-category-history-filter-'+categoryId)
        .props.onPress());
      expect(v.nodes('internal-product-category-history-item-'+firstId).length)
        .toBeGreaterThan(0);
      expect(v.nodes('internal-product-category-history-item-'+secondId))
        .toHaveLength(0);
      expect(read).toHaveBeenCalledTimes(1);
      act(()=>v.button('internal-product-category-history-all').props.onPress());
      expect(v.nodes('internal-product-category-history-item-'+secondId).length)
        .toBeGreaterThan(0);
      const ui=JSON.stringify(v.renderer.toJSON());
      expect(ui).toContain('ONAYSIZ');
      expect(ui).toContain('Gıda');
      expect(ui).toContain('Satışta kullanılmaz');
      expect(ui).not.toMatch(/Satış tamamlandı|Fiyat: [0-9]|Ödeme onaylandı/);
    }finally{v.dispose();}
  },
);

test('CASHIER/AUDITOR, expired or foreign store never see history or issue GET',()=>{
  const read=jest.fn();client(read);
  const v=render();
  try {
    v.update(session('CASHIER'));
    expect(v.nodes('internal-product-category-history')).toHaveLength(0);
    v.update(session('AUDITOR'));
    expect(v.nodes('internal-product-category-history')).toHaveLength(0);
    v.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
    expect(v.nodes('internal-product-category-history')).toHaveLength(0);
    v.update(session(),originStoreId);
    expect(v.nodes('internal-product-category-history')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
  }finally{v.dispose();}
});

test('empty history and unknown category name never imply a published category',async()=>{
  const read=jest.fn().mockResolvedValueOnce(page([]))
    .mockResolvedValueOnce(page([first]));client(read);
  const v=render();
  try {
    await v.refresh();
    expect(v.nodes('internal-product-category-history-empty').length)
      .toBeGreaterThan(0);
    v.update(session(),storeId,productId,'https://pos.example.test',[]);
    await v.refresh();
    expect(JSON.stringify(v.renderer.toJSON())).toContain('Kategori önerisi ID:');
    expect(JSON.stringify(v.renderer.toJSON())).not.toContain('Kategorideki satılabilir');
  }finally{v.dispose();}
});

test('duplicate tap issues only one GET; stale late response ignored on A-B-A',async()=>{
  let resolve!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{resolve=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const original=session(),v=render(original);
  try {
    const press=v.button('internal-product-category-history-refresh')
      .props.onPress as ()=>void;
    act(()=>{press();press();press();});
    expect(read).toHaveBeenCalledTimes(1);
    v.update({...original,accessToken:'TOKEN_B'});
    v.update(original);
    await act(async()=>{resolve(page([first]));await pending;});
    expect(v.nodes('internal-product-category-history-item-'+firstId))
      .toHaveLength(0);
    expect(v.nodes('internal-product-category-history-notice'))
      .toHaveLength(0);
  }finally{v.dispose();}
});

test('product/base URL change retires pending result and old filter callback',async()=>{
  const read=jest.fn().mockResolvedValueOnce(page([first,second]));
  client(read);
  const v=render();
  try {
    await v.refresh();
    const retained=v.button('internal-product-category-history-filter-'+categoryId)
      .props.onPress as ()=>void;
    v.update(session(),storeId,otherProductId,'https://other.example.test');
    act(()=>retained());
    expect(v.nodes('internal-product-category-history-item-'+firstId))
      .toHaveLength(0);
    expect(v.nodes('internal-product-category-history-notice'))
      .toHaveLength(0);
    expect(read).toHaveBeenCalledTimes(1);
  }finally{v.dispose();}
});

test('403, disabled feature, offline and malformed product history clear old rows',
  async()=>{
    const read=jest.fn()
      .mockResolvedValueOnce(page([first]))
      .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
      .mockResolvedValueOnce(page([first]))
      .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR',404))
      .mockResolvedValueOnce(page([first]))
      .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
      .mockResolvedValueOnce(page([{...first,productId:otherProductId}]));
    client(read);
    const v=render();
    try {
      for(let i=0;i<3;i++){
        await v.refresh();
        expect(v.nodes('internal-product-category-history-item-'+firstId).length)
          .toBeGreaterThan(0);
        await v.refresh();
        expect(v.nodes('internal-product-category-history-item-'+firstId))
          .toHaveLength(0);
        expect(v.nodes('internal-product-category-history-notice').length)
          .toBeGreaterThan(0);
      }
      await v.refresh();
      expect(v.nodes('internal-product-category-history-item-'+firstId))
        .toHaveLength(0);
      expect(JSON.stringify(v.renderer.toJSON())).toContain('doğrulanamadı');
    }finally{v.dispose();}
  });

test('second page duplicate category fails closed instead of stale category mix',
  async()=>{
    const firstPage=Array.from({length:20},(_,i)=>({
      ...first,
      id:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000001',
      categoryId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000002',
    }));
    const read=jest.fn().mockResolvedValueOnce(page(firstPage,0,true))
      .mockResolvedValueOnce(page([{
        ...second,categoryId:firstPage[0].categoryId,
      }],1,false));client(read);
    const v=render();
    try {
      await v.refresh();
      expect(v.nodes('internal-product-category-history-more').length)
        .toBeGreaterThan(0);
      await act(async()=>{
        v.button('internal-product-category-history-more').props.onPress();
      });
      expect(read).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,productId,page:1,limit:20,
      });
      expect(v.nodes('internal-product-category-history-item-'+firstPage[0].id))
        .toHaveLength(0);
      expect(JSON.stringify(v.renderer.toJSON())).toContain('doğrulanamadı');
    }finally{v.dispose();}
  });

test('unmounting while GET pending cannot restore detached category evidence',
  async()=>{
    let resolve!:(value:ReturnType<typeof page>)=>void;
    const pending=new Promise<ReturnType<typeof page>>(r=>{resolve=r;});
    const read=jest.fn().mockReturnValue(pending);client(read);
    const v=render();
    act(()=>v.button('internal-product-category-history-refresh').props.onPress());
    v.dispose();
    await act(async()=>{resolve(page([first]));await pending;});
    expect(read).toHaveBeenCalledTimes(1);
  });


test.each(['light','dark'] as const)(
  '%s category history preserves the selected loaded relation on pagination, resets on refresh',
  async scheme => {
    const rows = [first, ...Array.from({length:19}, (_,i) => ({
      ...first,
      id:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000001',
      categoryId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000002',
    }))];
    let finish!: (value: ReturnType<typeof page>) => void;
    const pending = new Promise<ReturnType<typeof page>>(r=>{finish=r;});
    const read = jest.fn().mockResolvedValueOnce(page(rows,0,true))
      .mockReturnValueOnce(pending).mockResolvedValueOnce(page([first,second]));
    client(read);
    const v = render(session('OWNER'),scheme);
    const prefix = 'internal-product-category-history-';
    try {
      await v.refresh();
      act(()=>v.button(prefix+'filter-'+categoryId).props.onPress());
      expect(JSON.stringify(v.nodes(prefix+'count')[0].props.children)).toContain('1 / 20');
      const oldAll = v.button(prefix+'all').props.onPress;
      act(()=>v.button(prefix+'more').props.onPress());
      expect(v.button(prefix+'all').props.disabled).toBe(true);
      const disabledAll = v.button(prefix+'all').props.onPress;
      const disabledMore = v.button(prefix+'more').props.onPress;
      act(()=>{oldAll(); disabledAll(); disabledMore();});
      await act(async()=>{finish(page([second],1,false)); await pending;});
      act(()=>{disabledAll(); disabledMore();});
      expect(v.nodes(prefix+'item-'+firstId).length).toBeGreaterThan(0);
      expect(v.nodes(prefix+'item-'+secondId)).toHaveLength(0);
      expect(JSON.stringify(v.nodes(prefix+'count')[0].props.children)).toContain('1 / 21');
      expect(read).toHaveBeenCalledTimes(2);
      expect(read).toHaveBeenNthCalledWith(2,{
        accessToken:'TOKEN_A',merchantId,storeId,productId,page:1,limit:20,
      });
      act(()=>v.button(prefix+'all').props.onPress());
      expect(v.nodes(prefix+'item-'+secondId).length).toBeGreaterThan(0);
      expect(JSON.stringify(v.nodes(prefix+'count')[0].props.children)).toContain('21 / 21');
      act(()=>v.button(prefix+'filter-'+categoryId).props.onPress());
      await v.refresh();
      expect(v.nodes(prefix+'item-'+secondId).length).toBeGreaterThan(0);
      expect(JSON.stringify(v.nodes(prefix+'count')[0].props.children)).toContain('2 / 2');
      expect(read).toHaveBeenCalledTimes(3);
    } finally {v.dispose();}
  },
);

test('failed category history pagination clears the loaded filter and evidence', async()=>{
  const rows = [first, ...Array.from({length:19},(_,i)=>({
    ...first,
    id:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000001',
    categoryId:(i+1).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000002',
  }))];
  const read=jest.fn().mockResolvedValueOnce(page(rows,0,true))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce(page([first,second]));client(read);
  const v=render();
  const prefix='internal-product-category-history-';
  try {
    await v.refresh();
    act(()=>v.button(prefix+'filter-'+categoryId).props.onPress());
    await act(async()=>{v.button(prefix+'more').props.onPress();});
    expect(v.nodes(prefix+'count')).toHaveLength(0);
    expect(v.nodes(prefix+'item-'+firstId)).toHaveLength(0);
    expect(v.nodes(prefix+'notice').length).toBeGreaterThan(0);
    await v.refresh();
    expect(v.nodes(prefix+'item-'+firstId).length).toBeGreaterThan(0);
    expect(v.nodes(prefix+'item-'+secondId).length).toBeGreaterThan(0);
    expect(read).toHaveBeenCalledTimes(3);
  } finally {v.dispose();}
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
  const read=jest.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(page([first]));
  client(read);
  const v=render();
  const refresh=()=>v.button('internal-product-category-history-refresh').props.onPress;
  const rows=()=>v.nodes('internal-product-category-history-item-'+firstId);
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
    await act(async()=>{finish(page([first]));await pending;});
    expect(rows()).toHaveLength(0);
    await v.refresh();
    expect(read).toHaveBeenCalledTimes(2);
    expect(rows().length).toBeGreaterThan(0);
  }finally{
    v.dispose();
    AppState.currentState=originalState;
    subscription.mockRestore();
  }
});
