import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCatalogListPanel from '../src/features/catalog/InternalCatalogListPanel';
import InternalProductMutationPanel from '../src/features/catalog/InternalProductMutationPanel';
import InternalPriceDraftPanel from '../src/features/catalog/InternalPriceDraftPanel';
import InternalProductCategoryProposalPanel from '../src/features/catalog/InternalProductCategoryProposalPanel';
import InternalStockObservationCreatePanel from '../src/features/catalog/InternalStockObservationCreatePanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalProductListItem,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const initialAppState = AppState.currentState;
beforeEach(() => { AppState.currentState = 'active'; });
afterEach(() => { AppState.currentState = initialAppState; });
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const productId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const product: InternalProductListItem = {
  id: productId, sku: 'SKU-01', description: 'Elma', barcodes: ['000123'],
};
const page = (products: readonly InternalProductListItem[], n=0, hasNext=false) => ({
  merchantId, storeId, page: n, limit: 20, hasNext, products,
});
function session(role: 'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR' = 'OWNER'): PosSessionSnapshot {
  return {
    accessToken: 'MEMORY_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id:userId, displayName:'Sahip'},
    context: {userId, merchants: [
      {id:merchantId, name:'Market', role, stores:[{id:storeId, name:'Merkez', code:'01'}]},
    ]},
  };
}
function setClient(listInternalProducts: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(start:PosSessionSnapshot=session(), scheme:'light'|'dark'='light') {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const element=(s:PosSessionSnapshot, store=storeId, baseUrl='https://pos.example.test') => (
    <InternalCatalogListPanel session={s} merchantId={merchantId} storeId={store}
      baseUrl={baseUrl} palette={getPosPalette(scheme)}/>
  );
  act(()=>{renderer=ReactTestRenderer.create(element(start));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(x=>typeof x.props.onPress==='function')!;
  const rows=()=>renderer.root.findAllByProps({testID:'internal-catalog-item-'+productId});
  const notice=()=>renderer.root.findAllByProps({testID:'internal-catalog-notice'});
  return {renderer, button, rows, notice,
    update:(s:PosSessionSnapshot, store=storeId, baseUrl='https://pos.example.test') =>
      act(()=>renderer.update(element(s,store,baseUrl)))};
}

test.each(['light','dark'] as const)(
  '%s: OWNER explicitly reads exact unpriced identities, no automatic request', async scheme => {
    const list=jest.fn().mockResolvedValue(page([product]));
    setClient(list);
    const view=render(session(),scheme);
    try {
      expect(list).not.toHaveBeenCalled();
      await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
      expect(list).toHaveBeenCalledTimes(1);
      expect(list).toHaveBeenCalledWith({
        accessToken:'MEMORY_A',merchantId,storeId,page:0,limit:20,
      });
      expect(view.rows().length).toBeGreaterThan(0);
      const ui=JSON.stringify(view.renderer.toJSON());
      expect(ui).toContain('000123');
      expect(ui).not.toMatch(/Ödeme onaylandı|Fiyat: [0-9]|Stok: [0-9]/);
      expect(view.renderer.root.findAllByProps({testID:'internal-catalog-more'}))
        .toHaveLength(0);
    } finally {act(()=>view.renderer.unmount());}
  },
);


test('manager searches identities without adding a cashier price or automatic request', async () => {
  const list = jest.fn().mockResolvedValue(page([product]));
  setClient(list);
  const view = render(session('MANAGER'));
  try {
    act(() => {
      view.renderer.root.findByProps({testID: 'internal-catalog-search'})
        .props.onChangeText('000123');
    });
    expect(list).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-catalog-refresh').props.onPress();
    });
    expect(list).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
      query: '000123',
    });
    expect(view.rows().length).toBeGreaterThan(0);
    expect(JSON.stringify(view.renderer.toJSON())).not.toMatch(/Ödenecek: [0-9]/);
  } finally {
    act(() => view.renderer.unmount());
  }
});

test('editing search while response pending invalidates old results and handlers', async () => {
  let finish!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {finish = r;});
  const list = jest.fn().mockReturnValueOnce(pending)
    .mockResolvedValueOnce(page([product]));
  setClient(list);
  const view = render();
  try {
    act(() => {
      view.renderer.root.findByProps({testID: 'internal-catalog-search'})
        .props.onChangeText('apple');
      view.button('internal-catalog-refresh').props.onPress();
    });
    expect(list).toHaveBeenCalledTimes(1);
    act(() => {
      view.renderer.root.findByProps({testID: 'internal-catalog-search'})
        .props.onChangeText('pear');
    });
    await act(async () => {finish(page([product])); await pending;});
    expect(view.rows()).toHaveLength(0);
    await act(async () => {view.button('internal-catalog-refresh').props.onPress();});
    expect(list).toHaveBeenNthCalledWith(2, {
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
      query: 'pear',
    });
    expect(view.rows().length).toBeGreaterThan(0);
  } finally {
    act(() => view.renderer.unmount());
  }
});

test('MANAGER sees own store, CASHIER/AUDITOR cannot see or trigger product list', () => {
  const list=jest.fn();
  setClient(list);
  const view=render(session('MANAGER'));
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-list'}))
    .not.toHaveLength(0);
  view.update(session('CASHIER'));
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-list'}))
    .toHaveLength(0);
  view.update(session('AUDITOR'));
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-list'}))
    .toHaveLength(0);
  expect(list).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('foreign store, expired session and forged user scope hide products', () => {
  const list=jest.fn(); setClient(list);
  const view=render(session());
  view.update(session(),'94b53896-e56a-494f-a857-eac555c43b0e');
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-list'})).toHaveLength(0);
  const expired={...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'};
  view.update(expired);
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-list'})).toHaveLength(0);
  const wrong={...session(),context:{...session().context,userId:storeId}};
  view.update(wrong);
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-list'})).toHaveLength(0);
  expect(list).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('page 0 then page 1 appends bounded identities without duplicate requests', async()=>{
  const first:InternalProductListItem[]=Array.from({length:20},(_,i)=>({
    id:String(i+1).padStart(8,'0')+'-0000-4000-8000-000000000001',
    sku:'SKU-'+i,description:'Ürün '+i,barcodes:['00'+i],
  }));
  const list=jest.fn()
    .mockResolvedValueOnce(page(first,0,true))
    .mockResolvedValueOnce(page([product],1,false));
  setClient(list);
  const view=render();
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-more'}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.button('internal-catalog-more').props.onPress();});
  expect(list).toHaveBeenCalledTimes(2);
  expect(list).toHaveBeenNthCalledWith(2,{
    accessToken:'MEMORY_A',merchantId,storeId,page:1,limit:20,
  });
  expect(view.rows().length).toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-more'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test.each(['id', 'sku'])('duplicate product on subsequent page clears the earlier snapshot: %s', async(kind)=>{
  const first: InternalProductListItem[]=Array.from({length:20},(_,i)=>({
    id:String(i+1).padStart(8,'0')+'-0000-4000-8000-000000000001',
    sku:'A'+i,description:'Ürün '+i,barcodes:['0'+i],
  }));
  const list=jest.fn()
    .mockResolvedValueOnce(page(first,0,true))
    .mockResolvedValueOnce(page([kind === 'id' ? first[0] : {...first[0], id: '2005f337-2e39-4d03-813c-775b18af3608', barcodes: ['987']}],1,false));
  setClient(list);
  const view=render();
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  await act(async()=>{view.button('internal-catalog-more').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-item-'+first[0].id}))
    .toHaveLength(0);
  expect(String(view.notice()[0].props.children)).toContain('doğrulanamadı');
  expect(list).toHaveBeenCalledTimes(2);
  act(()=>view.renderer.unmount());
});

test('retained press callback never doubles an in-flight GET', async()=>{
  let complete!:(v:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{complete=r;});
  const list=jest.fn().mockReturnValue(pending);setClient(list);
  const view=render();
  const press=view.button('internal-catalog-refresh').props.onPress as ()=>void;
  act(()=>{press();press();press();});
  expect(list).toHaveBeenCalledTimes(1);
  await act(async()=>{complete(page([product]));await pending;});
  expect(view.rows().length).toBeGreaterThan(0);
  act(()=>view.renderer.unmount());
});

test('scope A→B→A cannot restore an earlier untrusted HTTP response', async()=>{
  let complete!:(v:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{complete=r;});
  const list=jest.fn().mockReturnValue(pending);setClient(list);
  const current=session();
  const view=render(current);
  act(()=>{view.button('internal-catalog-refresh').props.onPress();});
  view.update({...current,accessToken:'MEMORY_B'});
  view.update(current);
  await act(async()=>{complete(page([product]));await pending;});
  expect(view.rows()).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'internal-catalog-empty'}))
    .toHaveLength(0);
  expect(view.notice()).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('in-place bearer mutation revokes a delayed response even before render', async()=>{
  let complete!:(v:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{complete=r;});
  const list=jest.fn().mockReturnValue(pending);setClient(list);
  const live=session() as PosSessionSnapshot & {accessToken:string};
  const view=render(live);
  act(()=>{view.button('internal-catalog-refresh').props.onPress();});
  live.accessToken='ROTATED';
  await act(async()=>{complete(page([product]));await pending;});
  expect(view.rows()).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('403 clears stale list; network error never invents a page', async()=>{
  const list=jest.fn()
    .mockResolvedValueOnce(page([product]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403));
  setClient(list);
  const view=render();
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  expect(view.rows().length).toBeGreaterThan(0);
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  expect(view.rows()).toHaveLength(0);
  expect(String(view.notice()[0].props.children)).toContain('yetkin yok');
  act(()=>view.renderer.unmount());
});


test('existing list row opens versioned editor, and successful rename invalidates old list',async()=>{
  const detail = {id:productId,merchantId,sku:'SKU-01',
    description:'Elma',active:true,version:2};
  const updated = {...detail,description:'Kırmızı Elma',version:3};
  const list=jest.fn().mockResolvedValue(page([product]));
  const get=jest.fn().mockResolvedValue(detail);
  const rename=jest.fn().mockResolvedValue(updated);
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts:list,
    getInternalProductAdmin:get,
    renameInternalProduct:rename,
    disableInternalProduct:jest.fn(),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render(session('OWNER'));
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  expect(view.rows().length).toBeGreaterThan(0);
  act(()=>{view.button('internal-catalog-manage-'+productId).props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'internal-product-mutation'}).length)
    .toBeGreaterThan(0);
  expect(get).not.toHaveBeenCalled();
  await act(async()=>{
    view.button('internal-product-version-refresh').props.onPress();
  });
  expect(get).toHaveBeenCalledWith({
    accessToken:'MEMORY_A',merchantId,storeId,productId,
  });
  act(()=>{
    view.renderer.root.findByProps({testID:'internal-product-edit-description'})
      .props.onChangeText('Kırmızı Elma');
  });
  await act(async()=>{view.button('internal-product-rename-submit').props.onPress();});
  expect(rename).toHaveBeenCalledWith({
    accessToken:'MEMORY_A',merchantId,storeId,productId,
    expectedVersion:2,description:'Kırmızı Elma',
  });
  expect(view.rows()).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'internal-product-mutation'}))
    .toHaveLength(0);
  expect(String(view.notice()[0].props.children)).toContain('listeyi yenile');
  act(()=>view.renderer.unmount());
});

test('logout during selected editor hides edit controls and never writes',async()=>{
  const list=jest.fn().mockResolvedValue(page([product]));
  const get=jest.fn().mockResolvedValue({
    id:productId,merchantId,sku:'SKU-01',description:'Elma',active:true,version:0,
  });
  const rename=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts:list,getInternalProductAdmin:get,
    renameInternalProduct:rename,disableInternalProduct:jest.fn(),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render(session());
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  act(()=>{view.button('internal-catalog-manage-'+productId).props.onPress();});
  await act(async()=>{view.button('internal-product-version-refresh').props.onPress();});
  view.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
  expect(view.renderer.root.findAllByProps({testID:'internal-product-mutation'}))
    .toHaveLength(0);
  expect(rename).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});


test('OWNER chooses ONAYSIZ DRAFT from verified product list with manual lookup only',async()=>{
  const list=jest.fn().mockResolvedValue(page([product]));
  const find=jest.fn().mockResolvedValue({
    id:'1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec',merchantId,storeId,productId,
    currencyCode:'TRY',minorDigits:2,unitPriceMinor:'9007199254740993',
    version:'4',state:'DRAFT',
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts:list,findInternalPriceDraft:find,
    createInternalPriceDraft:jest.fn(),reviseInternalPriceDraft:jest.fn(),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render(session('OWNER'));
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  expect(view.rows().length).toBeGreaterThan(0);
  expect(find).not.toHaveBeenCalled();
  act(()=>{view.button('internal-catalog-price-draft-'+productId).props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'internal-price-draft-panel'}).length)
    .toBeGreaterThan(0);
  expect(JSON.stringify(view.renderer.toJSON())).toContain('SATIŞTA KULLANILMAZ');
  expect(find).not.toHaveBeenCalled();
  act(()=>{
    view.renderer.root.findByProps({testID:'internal-price-draft-currency'})
      .props.onChangeText('TRY');
  });
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  expect(find).toHaveBeenCalledWith({
    accessToken:'MEMORY_A',merchantId,storeId,productId,currencyCode:'TRY',
  });
  expect(JSON.stringify(view.renderer.toJSON())).toContain('9007199254740993');
  act(()=>view.renderer.unmount());
});


test('MANAGER selects a listed product for a manual unapproved category association', async () => {
  const categoryId = '1965a3c3-976b-4bb8-9393-55a277945841';
  const listProducts = jest.fn().mockResolvedValue(page([product]));
  const readCategories = jest.fn().mockResolvedValue({
    merchantId, storeId, page: 0, limit: 20, hasNext: false,
    categories: [{id: categoryId, merchantId, originStoreId: storeId,
      code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED'}],
  });
  const writeLink = jest.fn().mockResolvedValue({
    id: '78311567-b114-4bcf-a59a-bc13f2ec6d2a', merchantId,
    originStoreId: storeId, productId, categoryId, status: 'PROPOSED_UNVERIFIED',
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts: listProducts,
    listInternalCategoryProposals: readCategories,
    proposeInternalProductCategory: writeLink,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render(session('MANAGER'));
  try {
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-catalog-category-propose-' + productId,
    })).toHaveLength(0);
    await act(async () => {view.button('internal-catalog-refresh').props.onPress();});
    act(() => {view.button('internal-catalog-category-propose-' + productId).props.onPress();});
    expect(view.renderer.root.findAllByProps({testID: 'internal-product-category-panel'})
      .length).toBeGreaterThan(0);
    expect(readCategories).not.toHaveBeenCalled();
    expect(writeLink).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    expect(readCategories).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
    });
    await act(async () => {
      view.button('internal-product-category-propose-' + categoryId).props.onPress();
    });
    expect(writeLink).toHaveBeenCalledTimes(1);
    expect(writeLink).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, productId, categoryId,
    });
    act(() => {view.renderer.root.findByProps({testID: 'internal-catalog-search'})
      .props.onChangeText('pear');});
    expect(view.renderer.root.findAllByProps({testID: 'internal-product-category-panel'}))
      .toHaveLength(0);
    expect(writeLink).toHaveBeenCalledTimes(1);
  } finally {act(() => view.renderer.unmount());}
});


test('stock observation history is a separate manual OWNER/MANAGER read, not cashier stock', async () => {
  const listProducts = jest.fn().mockResolvedValue(page([product]));
  const readStock = jest.fn().mockResolvedValue({
    merchantId, storeId, page: 0, limit: 20, hasNext: false,
    observations: [{
      id: '65a94018-7b94-4a95-b5d3-ae15027ac3a9',
      merchantId, storeId, productId,
      unitProposalId: '1965a3c3-976b-4bb8-9393-55a277945841',
      quantityAtoms: 3, status: 'PROPOSED_UNVERIFIED',
    }],
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts: listProducts,
    listInternalStockObservations: readStock,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const priorState = AppState.currentState;
  AppState.currentState = 'active';
  const view = render(session('MANAGER'));
  try {
    expect(view.renderer.root.findAllByProps({testID: 'internal-stock-observations-panel'})
      .length).toBeGreaterThan(0);
    expect(readStock).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-stock-observations-refresh').props.onPress();
    });
    expect(readStock).toHaveBeenCalledTimes(1);
    expect(readStock).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('STOK BAKİYESİ DEĞİL');
    view.update(session('CASHIER'));
    expect(view.renderer.root.findAllByProps({testID: 'internal-stock-observations-panel'}))
      .toHaveLength(0);
    expect(readStock).toHaveBeenCalledTimes(1);
  } finally {
    act(() => view.renderer.unmount());
    AppState.currentState = priorState;
  }
});


test('merchant unit proposals are manager-only manual history, not cashier measurement', async () => {
  const readUnits = jest.fn().mockResolvedValue({
    merchantId, storeId, page: 0, limit: 20, hasNext: false,
    units: [{
      id: '2cfb8cbe-640e-4403-91c3-574e6c07c9c1',
      merchantId, originStoreId: storeId,
      unitCode: 'KG', dimension: 'MASS',
      proposedFractionalDigits: 3, status: 'PROPOSED_UNVERIFIED',
    }],
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalUnitProposals: readUnits,
    listInternalProducts: jest.fn().mockResolvedValue(page([product])),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render(session('MANAGER'));
  try {
    expect(view.renderer.root.findAllByProps({testID: 'internal-unit-proposals-panel'})
      .length).toBeGreaterThan(0);
    expect(readUnits).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-unit-proposals-refresh').props.onPress();
    });
    expect(readUnits).toHaveBeenCalledTimes(1);
    expect(readUnits).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('Birim onayı yok');
    view.update(session('CASHIER'));
    expect(view.renderer.root.findAllByProps({testID: 'internal-unit-proposals-panel'}))
      .toHaveLength(0);
    expect(readUnits).toHaveBeenCalledTimes(1);
  } finally {act(() => view.renderer.unmount());}
});


test('only a server-listed manager product can open manual UNVERIFIED stock proposal', async () => {
  const unitId = '1965a3c3-976b-4bb8-9393-55a277945841';
  const getProducts = jest.fn().mockResolvedValue(page([product]));
  const getUnits = jest.fn().mockResolvedValue({
    merchantId, storeId, page: 0, limit: 20, hasNext: false,
    units: [{
      id: unitId, merchantId, originStoreId: storeId,
      unitCode: 'EA', dimension: 'COUNT',
      proposedFractionalDigits: 0, status: 'PROPOSED_UNVERIFIED',
    }],
  });
  const write = jest.fn().mockResolvedValue({
    id: '65a94018-7b94-4a95-b5d3-ae15027ac3a9',
    merchantId, storeId, productId, unitProposalId: unitId,
    quantityAtoms: 5, status: 'PROPOSED_UNVERIFIED',
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts: getProducts,
    listInternalUnitProposals: getUnits,
    proposeInternalStockObservation: write,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render(session('MANAGER'));
  try {
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-catalog-stock-count-propose-' + productId,
    })).toHaveLength(0);
    expect(write).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-catalog-refresh').props.onPress();});
    act(() => {
      view.button('internal-catalog-stock-count-propose-' + productId).props.onPress();
    });
    expect(view.renderer.root.findAllByProps({testID: 'internal-stock-create-panel'})
      .length).toBeGreaterThan(0);
    expect(getUnits).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-stock-create-load-units').props.onPress();});
    expect(getUnits).toHaveBeenCalledTimes(1);
    expect(getUnits).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
    });
    act(() => {view.button('internal-stock-create-select-' + unitId).props.onPress();});
    act(() => {
      view.renderer.root.findByProps({testID: 'internal-stock-create-quantity'})
        .props.onChangeText('5');
    });
    await act(async () => {view.button('internal-stock-create-submit').props.onPress();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, productId,
      unitProposalId: unitId, quantityAtoms: 5,
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BU STOK BAKİYESİ DEĞİLDİR');
    act(() => {
      view.renderer.root.findByProps({testID: 'internal-catalog-search'})
        .props.onChangeText('another');
    });
    expect(view.renderer.root.findAllByProps({testID: 'internal-stock-create-panel'}))
      .toHaveLength(0);
    expect(write).toHaveBeenCalledTimes(1);
  } finally {act(() => view.renderer.unmount());}
});

test('role and store change revoke selected price DRAFT before any write',async()=>{
  const list=jest.fn().mockResolvedValue(page([product]));
  const create=jest.fn(),revise=jest.fn(),find=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts:list,findInternalPriceDraft:find,
    createInternalPriceDraft:create,reviseInternalPriceDraft:revise,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render(session('MANAGER'));
  await act(async()=>{view.button('internal-catalog-refresh').props.onPress();});
  act(()=>{view.button('internal-catalog-price-draft-'+productId).props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'internal-price-draft-panel'}).length)
    .toBeGreaterThan(0);
  view.update(session('CASHIER'));
  expect(view.renderer.root.findAllByProps({testID:'internal-price-draft-panel'}))
    .toHaveLength(0);
  view.update(session('MANAGER'),'94b53896-e56a-494f-a857-eac555c43b0e');
  expect(view.renderer.root.findAllByProps({testID:'internal-price-draft-panel'}))
    .toHaveLength(0);
  expect(find).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
  expect(revise).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: MANAGER keyboard Enter searches scoped identities only after explicit submit',
  async scheme => {
    const list = jest.fn().mockResolvedValue(page([product]));
    setClient(list);
    const view = render(session('MANAGER'), scheme);
    try {
      const input = view.renderer.root.findByProps({testID: 'internal-catalog-search'});
      expect(input.props.returnKeyType).toBe('search');
      act(() => {input.props.onChangeText('000123');});
      expect(list).not.toHaveBeenCalled();
      await act(async () => {input.props.onSubmitEditing();});
      expect(list).toHaveBeenCalledTimes(1);
      expect(list).toHaveBeenCalledWith({
        accessToken: 'MEMORY_A', merchantId, storeId,
        page: 0, limit: 20, query: '000123',
      });
      expect(view.rows().length).toBeGreaterThan(0);
      const ui = JSON.stringify(view.renderer.toJSON());
      expect(ui).toContain('000123');
      expect(ui).not.toMatch(/Ödenecek: [0-9]|Stok: [0-9]|Ödeme onaylandı/);
    } finally {
      act(() => view.renderer.unmount());
    }
  },
);

test.each(['OWNER', 'MANAGER'] as const)(
  '%s rejects invalid text on refresh and Enter, then accepts a corrected search',
  async role => {
    const list = jest.fn().mockResolvedValue(page([product]));
    setClient(list);
    const view = render(session(role));
    const input = () => view.renderer.root.findByProps({testID: 'internal-catalog-search'});
    const refresh = () => view.button('internal-catalog-refresh');
    try {
      for (const query of ['a\u0080b', 'a\u009fb', 'a\ud800', '\udc00b', '\n', 'a'.repeat(65)]) {
        act(() => {
          input().props.onChangeText(query);
          // A scanner can submit before the controlled field rerenders.
          input().props.onSubmitEditing();
        });
        expect(refresh().props.disabled).toBe(true);
        expect(refresh().props.accessibilityState.disabled).toBe(true);
        act(() => {refresh().props.onPress();});
        expect(list).not.toHaveBeenCalled();
      }
      expect(view.renderer.root.findByProps({testID: 'internal-catalog-search-error'}))
        .toBeDefined();
      act(() => {input().props.onChangeText('  Gıda 🍎  ');});
      expect(refresh().props.disabled).toBe(false);
      expect(view.renderer.root.findAllByProps({testID: 'internal-catalog-search-error'}))
        .toHaveLength(0);
      await act(async () => {input().props.onSubmitEditing();});
      expect(list).toHaveBeenCalledTimes(1);
      expect(list).toHaveBeenCalledWith({
        accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20, query: 'Gıda 🍎',
      });
    } finally {act(() => view.renderer.unmount());}
  },
);

test('admin Enter deduplicates pending GET and ignores stale response after query edit', async () => {
  let resolveOld!: (value: ReturnType<typeof page>) => void;
  const old = new Promise<ReturnType<typeof page>>(r => {resolveOld = r;});
  const list = jest.fn().mockReturnValueOnce(old)
    .mockResolvedValueOnce(page([product]));
  setClient(list);
  const view = render(session('OWNER'));
  try {
    const input = view.renderer.root.findByProps({testID: 'internal-catalog-search'});
    act(() => {
      input.props.onChangeText('old-code');
      input.props.onSubmitEditing();
      input.props.onSubmitEditing();
      input.props.onSubmitEditing();
    });
    expect(list).toHaveBeenCalledTimes(1);
    act(() => {input.props.onChangeText('new-code');});
    await act(async () => {resolveOld(page([product])); await old;});
    expect(view.rows()).toHaveLength(0);
    await act(async () => {input.props.onSubmitEditing();});
    expect(list).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenNthCalledWith(2, {
      accessToken: 'MEMORY_A', merchantId, storeId,
      page: 0, limit: 20, query: 'new-code',
    });
    expect(view.rows().length).toBeGreaterThan(0);
  } finally {
    act(() => view.renderer.unmount());
  }
});

test('cashier role cannot retain administrator Enter search callback after scope revocation', () => {
  const list = jest.fn().mockResolvedValue(page([product]));
  setClient(list);
  const view = render(session('MANAGER'));
  const input = view.renderer.root.findByProps({testID: 'internal-catalog-search'});
  const staleEnter = input.props.onSubmitEditing as () => void;
  view.update(session('CASHIER'));
  expect(view.renderer.root.findAllByProps({testID: 'internal-catalog-search'}))
    .toHaveLength(0);
  act(() => {staleEnter();});
  expect(list).not.toHaveBeenCalled();
  act(() => view.renderer.unmount());
});

test('selected catalog row passes known aliases to versioned manager form',async()=>{
  const aliases=Array.from({length:200},(_,i)=>'ALIAS-'+i);
  const list=jest.fn().mockResolvedValue(page([{...product,barcodes:aliases}]));
  const get=jest.fn().mockResolvedValue({
    id:productId,merchantId,sku:product.sku,description:product.description,active:true,version:3,
  });
  const add=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts:list,getInternalProductAdmin:get,addInternalProductBarcode:add,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  try{
    await act(async()=>view.button('internal-catalog-refresh').props.onPress());
    act(()=>view.button('internal-catalog-manage-'+productId).props.onPress());
    await act(async()=>view.button('internal-product-version-refresh').props.onPress());
    expect(view.button('internal-product-add-barcode-submit').props.disabled).toBe(true);
    expect(view.renderer.root.findAllByProps({testID:'internal-product-barcode-limit'}).length).toBeGreaterThan(0);
    expect(get).toHaveBeenCalledTimes(1);
    expect(add).not.toHaveBeenCalled();
  }finally{act(()=>view.renderer.unmount());}
});

test.each(['light','dark'] as const)(
  '%s admin pagination and row actions cannot replay an obsolete query or page',
  async scheme => {
    const makeRows=(start:number):InternalProductListItem[]=>[product,
      ...Array.from({length:19},(_,i)=>({
        id:String(start+i).padStart(8,'0')+'-0000-4000-8000-000000000001',
        sku:'SKU-'+(start+i),description:'Ürün '+(start+i),barcodes:['00'+(start+i)],
      }))];
    const oldRows=makeRows(10),newRows=makeRows(50);
    const last={id:'00000099-0000-4000-8000-000000000001',
      sku:'SKU-99',description:'Armut',barcodes:['0099']};
    let finish!:(v:ReturnType<typeof page>)=>void;
    const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
    const list=jest.fn().mockResolvedValueOnce(page(oldRows,0,true))
      .mockResolvedValueOnce(page(newRows,0,true)).mockReturnValueOnce(pending);
    setClient(list);
    const v=render(session('MANAGER'),scheme);
    const press=(id:string)=>v.button(id).props.onPress as ()=>void;
    const type=(value:string)=>act(()=>v.renderer.root.findByProps({
      testID:'internal-catalog-search',
    }).props.onChangeText(value));
    const nodes=(testID:string)=>v.renderer.root.findAllByProps({testID});
    const rowActions=()=>['manage','price-draft','category-propose','stock-count-propose']
      .map(action=>press('internal-catalog-'+action+'-'+productId));
    const noEditor=()=>['internal-product-mutation','internal-price-draft-panel',
      'internal-product-category-panel','internal-stock-create-panel']
      .forEach(id=>expect(nodes(id)).toHaveLength(0));
    try {
      type('Elma');
      await act(async()=>{press('internal-catalog-refresh')();});
      const staleMore=press('internal-catalog-more');
      const staleRefresh=press('internal-catalog-refresh');
      const staleRows=rowActions();
      type('Armut');
      await act(async()=>{staleMore();staleRows.forEach(fn=>fn());});
      expect(list).toHaveBeenCalledTimes(1);
      expect(v.rows()).toHaveLength(0);
      await act(async()=>{press('internal-catalog-refresh')();});
      expect(list).toHaveBeenNthCalledWith(2,{
        accessToken:'MEMORY_A',merchantId,storeId,page:0,limit:20,query:'Armut',
      });
      await act(async()=>{
        staleMore();staleRefresh();staleRows.forEach(fn=>fn());
      });
      expect(list).toHaveBeenCalledTimes(2);
      noEditor();
      expect(nodes('internal-catalog-item-'+oldRows[1].id)).toHaveLength(0);
      const more=press('internal-catalog-more');
      const oldPageRows=rowActions();
      act(()=>more());
      expect(list).toHaveBeenNthCalledWith(3,{
        accessToken:'MEMORY_A',merchantId,storeId,page:1,limit:20,query:'Armut',
      });
      const disabledRefresh=press('internal-catalog-refresh');
      const disabledMore=press('internal-catalog-more');
      const disabledRows=rowActions();
      await act(async()=>{finish(page([last],1,false));await pending;});
      await act(async()=>{
        more();disabledRefresh();disabledMore();
        [...oldPageRows,...disabledRows].forEach(fn=>fn());
      });
      expect(list).toHaveBeenCalledTimes(3);
      noEditor();
      expect(nodes('internal-catalog-item-'+newRows[1].id).length).toBeGreaterThan(0);
      expect(nodes('internal-catalog-item-'+last.id).length).toBeGreaterThan(0);
      act(()=>press('internal-catalog-manage-'+productId)());
      expect(nodes('internal-product-mutation').length).toBeGreaterThan(0);
    } finally {act(()=>v.renderer.unmount());}
  },
);

test('confirmed catalog edit retires an outstanding pagination snapshot',async()=>{
  const first:InternalProductListItem[]=[product,...Array.from({length:19},(_,i)=>({
    id:String(i+1).padStart(8,'0')+'-0000-4000-8000-000000000001',
    sku:'SKU-'+i,description:'Ürün '+i,barcodes:['00'+i],
  }))];
  const last={id:'00000099-0000-4000-8000-000000000001',
    sku:'SKU-99',description:'Armut',barcodes:['0099']};
  const detail={id:productId,merchantId,sku:product.sku,
    description:product.description,active:true,version:2};
  const updated={...detail,description:'Kırmızı Elma',version:3};
  let finish!:(v:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const list=jest.fn().mockResolvedValueOnce(page(first,0,true))
    .mockReturnValueOnce(pending).mockResolvedValueOnce(page([{...product,description:updated.description}]));
  const get=jest.fn().mockResolvedValue(detail);
  const rename=jest.fn().mockResolvedValue(updated);
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalProducts:list,getInternalProductAdmin:get,renameInternalProduct:rename,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const v=render();
  try {
    await act(async()=>{v.button('internal-catalog-refresh').props.onPress();});
    act(()=>v.button('internal-catalog-manage-'+productId).props.onPress());
    await act(async()=>{v.button('internal-product-version-refresh').props.onPress();});
    act(()=>v.renderer.root.findByProps({testID:'internal-product-edit-description'})
      .props.onChangeText(updated.description));
    act(()=>v.button('internal-catalog-more').props.onPress());
    expect(list).toHaveBeenCalledTimes(2);
    await act(async()=>{v.button('internal-product-rename-submit').props.onPress();});
    expect(rename).toHaveBeenCalledTimes(1);
    expect(v.rows()).toHaveLength(0);
    await act(async()=>{finish(page([last],1,false));await pending;});
    expect(v.rows()).toHaveLength(0);
    expect(v.renderer.root.findAllByProps({testID:'internal-catalog-item-'+last.id}))
      .toHaveLength(0);
    expect(String(v.notice()[0].props.children)).toContain('listeyi yenile');
    await act(async()=>{v.button('internal-catalog-refresh').props.onPress();});
    expect(list).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(v.renderer.toJSON())).toContain(updated.description);
  } finally {act(()=>v.renderer.unmount());}
});


test.each([
  ['manage', InternalProductMutationPanel],
  ['price-draft', InternalPriceDraftPanel],
  ['category-propose', InternalProductCategoryProposalPanel],
  ['stock-count-propose', InternalStockObservationCreatePanel],
] as const)('%s cancellation belongs to the exact editor selection, including A-B-A', async (action, Panel) => {
  const second = {...product, id: '30c8c9c1-20bc-438e-9cbf-c28483fe826d',
    sku: 'SKU-02', description: 'Armut', barcodes: ['000124']};
  const list = jest.fn().mockResolvedValue(page([product, second]));
  setClient(list);
  const view = render();
  const select = (id: string) => {
    act(() => {view.button('internal-catalog-' + action + '-' + id).props.onPress();});
  };
  const editor = () => view.renderer.root.findByType(Panel);
  try {
    await act(async () => {view.button('internal-catalog-refresh').props.onPress();});
    select(product.id);
    const cancelA = editor().props.onCancel;
    expect(editor().props.productId).toBe(product.id);
    select(second.id);
    expect(editor().props.productId).toBe(second.id);
    act(() => {cancelA();});
    expect(editor().props.productId).toBe(second.id);
    const cancelB = editor().props.onCancel;
    act(() => {cancelB();});
    expect(view.renderer.root.findAllByType(Panel)).toHaveLength(0);
    select(product.id);
    act(() => {cancelA();});
    expect(editor().props.productId).toBe(product.id);
    const cancelCurrent = editor().props.onCancel;
    act(() => {cancelCurrent();});
    expect(view.renderer.root.findAllByType(Panel)).toHaveLength(0);
    expect(list).toHaveBeenCalledTimes(1);
  } finally {act(() => view.renderer.unmount());}
});


test.each(['light','dark'] as const)(
  '%s admin clear search invalidates pending GET and obsolete input actions without fetching',
  async scheme => {
    let finish!: (value: ReturnType<typeof page>) => void;
    const pending = new Promise<ReturnType<typeof page>>(resolve => {finish=resolve;});
    const list = jest.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(page([product]));
    setClient(list);
    const v = render(session('MANAGER'),scheme);
    const input = () => v.renderer.root.findByProps({testID:'internal-catalog-search'});
    const nodes = (testID:string) => v.renderer.root.findAllByProps({testID});
    try {
      expect(nodes('internal-catalog-search-clear')).toHaveLength(0);
      act(()=>{input().props.onChangeText('old-code');input().props.onSubmitEditing();});
      expect(list).toHaveBeenCalledTimes(1);
      const staleEdit = input().props.onChangeText;
      const staleEnter = input().props.onSubmitEditing;
      const staleClear = v.button('internal-catalog-search-clear').props.onPress;
      act(()=>{staleClear();staleClear();});
      expect(input().props.value).toBe('');
      expect(nodes('internal-catalog-search-clear')).toHaveLength(0);
      expect(v.button('internal-catalog-refresh').props.disabled).toBe(false);
      act(()=>{input().props.onChangeText('000123');});
      act(()=>{staleEdit('old-code');staleEnter();staleClear();});
      expect(input().props.value).toBe('000123');
      expect(list).toHaveBeenCalledTimes(1);
      await act(async()=>{finish(page([product]));await pending;});
      expect(v.rows()).toHaveLength(0);
      await act(async()=>{input().props.onSubmitEditing();});
      expect(list).toHaveBeenNthCalledWith(2,{
        accessToken:'MEMORY_A',merchantId,storeId,page:0,limit:20,query:'000123',
      });
      expect(v.rows().length).toBeGreaterThan(0);
      expect(String(nodes('internal-catalog-loaded-count')[0].props.children)).toContain('1 yüklenen ürün');
      act(()=>{v.button('internal-catalog-manage-'+productId).props.onPress();});
      expect(nodes('internal-product-mutation').length).toBeGreaterThan(0);
      act(()=>{v.button('internal-catalog-search-clear').props.onPress();});
      expect(v.rows()).toHaveLength(0);
      expect(nodes('internal-product-mutation')).toHaveLength(0);
      expect(nodes('internal-catalog-loaded-count')).toHaveLength(0);
      expect(list).toHaveBeenCalledTimes(2);
    } finally {act(()=>v.renderer.unmount());}
  },
);

test('admin empty search result distinguishes a filter from the whole active catalog',async()=>{
  const list=jest.fn().mockResolvedValue(page([]));setClient(list);
  const v=render();
  const nodes=(testID:string)=>v.renderer.root.findAllByProps({testID});
  try{
    act(()=>v.renderer.root.findByProps({testID:'internal-catalog-search'}).props.onChangeText('no-match'));
    await act(async()=>v.button('internal-catalog-refresh').props.onPress());
    expect(String(nodes('internal-catalog-empty')[0].props.children)).toContain('Aramana uygun');
    expect(String(nodes('internal-catalog-loaded-count')[0].props.children)).toContain('0 yüklenen ürün');
    act(()=>v.button('internal-catalog-search-clear').props.onPress());
    expect(list).toHaveBeenCalledTimes(1);
    expect(nodes('internal-catalog-empty')).toHaveLength(0);
    await act(async()=>v.button('internal-catalog-refresh').props.onPress());
    expect(String(nodes('internal-catalog-empty')[0].props.children)).toContain('Bu işletmede');
    expect(list).toHaveBeenNthCalledWith(2,{accessToken:'MEMORY_A',merchantId,storeId,page:0,limit:20});
  }finally{act(()=>v.renderer.unmount());}
});


test.each(['background', 'inactive', 'unknown'] as const)(
  'catalog blocks native reads in %s until confirmed active', async state => {
    const list = jest.fn().mockResolvedValue(page([product]));
    setClient(list);
    AppState.currentState = state;
    const view = render();
    try {
      await act(async () => {view.button('internal-catalog-refresh').props.onPress();});
      expect(list).not.toHaveBeenCalled();
      expect(view.rows()).toHaveLength(0);
      AppState.currentState = 'active';
      await act(async () => {view.button('internal-catalog-refresh').props.onPress();});
      expect(list).toHaveBeenCalledTimes(1);
      expect(view.rows().length).toBeGreaterThan(0);
    } finally {act(() => view.renderer.unmount());}
  },
);

test('a response before the background event is delivered cannot show catalog evidence', async () => {
  let finish!: (result: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(resolve => {finish = resolve;});
  const list = jest.fn().mockReturnValue(pending);
  setClient(list);
  const view = render();
  try {
    act(() => {view.button('internal-catalog-refresh').props.onPress();});
    expect(list).toHaveBeenCalledTimes(1);
    AppState.currentState = 'background';
    await act(async () => {finish(page([product])); await pending;});
    expect(view.rows()).toHaveLength(0);
  } finally {act(() => view.renderer.unmount());}
});
