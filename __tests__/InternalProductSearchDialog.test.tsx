import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AppState, Modal, type AppStateStatus} from 'react-native';
import InternalProductSearchDialog from
  '../src/features/catalog/InternalProductSearchDialog';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, type InternalProductListItem,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from
  '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const originalAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{jest.restoreAllMocks();AppState.currentState=originalAppState;});

const merchantId='0279b361-faa3-43f6-854c-4c02882f6001';
const storeId='63d2a3be-f66c-4ee7-a767-157b55cb2d7f';
const terminalId='47c9b347-ef16-4784-b0c2-61bf2bbad269';
const userId='e9fbb8de-78c9-4dad-a9fd-6c7a44489fc2';
const productId='3383be65-9151-464e-8244-3331ac6b65dd';
const store:PosStoreSelection={
  merchantId,storeId,merchantName:'Market',storeName:'Merkez',
};
const product:InternalProductListItem={
  id:productId,sku:'SKU-ELMA',description:'Elma',barcodes:['00123'],
};
const response=(items:readonly InternalProductListItem[])=>({
  merchantId,storeId,page:0,limit:20,hasNext:false,products:items,
});
function session(role:'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR'='CASHIER'):
    PosSessionSnapshot {
  return {
    accessToken:'TOKEN_A',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
    user:{id:userId,displayName:'Kasiyer'},
    context:{userId,merchants:[{
      id:merchantId,name:'Market',role,
      stores:[{id:storeId,name:'Merkez',code:'01'}],
    }]},
  };
}
function mockClient(search:jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    searchInternalCatalog:search,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial=session(),scheme:'light'|'dark'='light') {
  let tree!:ReactTestRenderer.ReactTestRenderer;
  const element=(s:PosSessionSnapshot,selected=store,term=terminalId,
    baseUrl='https://pos.example.test')=>(
    <InternalProductSearchDialog
      palette={getPosPalette(scheme)} baseUrl={baseUrl}
      session={s} store={selected} terminalId={term}/>
  );
  act(()=>{tree=ReactTestRenderer.create(element(initial));});
  const nodes=(id:string)=>tree.root.findAllByProps({testID:id});
  const button=(id:string)=>nodes(id).find(x=>typeof x.props.onPress==='function')!;
  const open=()=>act(()=>button('internal-product-search-open').props.onPress());
  const close=()=>act(()=>button('internal-product-search-close').props.onPress());
  const type=(value:string)=>act(()=>nodes('internal-terminal-search-input')
    .find(x=>typeof x.props.onChangeText==='function')!.props.onChangeText(value));
  return {tree,nodes,button,open,close,type,
    update:(s:PosSessionSnapshot,selected=store,term=terminalId,
      baseUrl='https://pos.example.test')=>
      act(()=>tree.update(element(s,selected,term,baseUrl))),
    dispose:()=>act(()=>tree.unmount())};
}

test.each(['light','dark'] as const)(
  '%s explicit dialog starts with zero GET and read-only identity preview',async scheme=>{
    const search=jest.fn().mockResolvedValue(response([product]));
    mockClient(search);
    const v=render(session('MANAGER'),scheme);
    try {
      expect(v.nodes('internal-product-search-open').length).toBeGreaterThan(0);
      expect(v.nodes('internal-terminal-search-panel')).toHaveLength(0);
      expect(search).not.toHaveBeenCalled();
      v.open();
      expect(v.nodes('internal-product-search-dialog').length).toBeGreaterThan(0);
      expect(v.nodes('internal-terminal-search-panel').length).toBeGreaterThan(0);
      expect(search).not.toHaveBeenCalled();
      v.type('Elma');
      expect(search).not.toHaveBeenCalled();
      await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
      expect(search).toHaveBeenCalledTimes(1);
      expect(search).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,terminalId,
        query:'Elma',page:0,limit:20,
      });
      act(()=>v.button('internal-terminal-local-select-'+productId).props.onPress());
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
      expect(JSON.stringify(v.tree.toJSON())).toContain('Sepete eklenmedi');
      expect(v.nodes('catalog-add-button')).toHaveLength(0);
      v.close();
      expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
      expect(v.nodes('internal-terminal-search-panel')).toHaveLength(0);
      expect(search).toHaveBeenCalledTimes(1);
      v.open();
      expect(v.nodes('internal-terminal-search-input').length).toBeGreaterThan(0);
      expect(v.nodes('internal-terminal-search-item-'+productId)).toHaveLength(0);
      expect(search).toHaveBeenCalledTimes(1);
    }finally{v.dispose();}
  },
);

test('expired session, AUDITOR and foreign store never open a product dialog',()=>{
  const search=jest.fn();mockClient(search);
  const v=render(session('CASHIER'));
  try {
    const oldOpen=v.button('internal-product-search-open').props.onPress as ()=>void;
    v.update(session('AUDITOR'));
    expect(v.nodes('internal-product-search-launcher')).toHaveLength(0);
    act(()=>oldOpen());
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
    expect(v.nodes('internal-product-search-launcher')).toHaveLength(0);
    v.update(session(),{...store,storeId:'94ef523e-6bac-4c71-9333-c0d52f6d6ee1'});
    expect(v.nodes('internal-product-search-launcher')).toHaveLength(0);
    v.update(session(),store,'BAD-TERMINAL-ID');
    expect(v.nodes('internal-product-search-launcher')).toHaveLength(0);
    expect(search).not.toHaveBeenCalled();
  }finally{v.dispose();}
});

test('Android back and close retire callbacks; old Close cannot cancel a new dialog',()=>{
  const search=jest.fn();mockClient(search);
  const v=render();
  try {
    v.open();
    const modal=v.tree.root.findAllByType(Modal)[0];
    expect(modal).toBeDefined();
    const oldBack=modal.props.onRequestClose as ()=>void;
    const oldClose=v.button('internal-product-search-close').props.onPress as ()=>void;
    const oldOpen=v.button('internal-product-search-open').props.onPress as ()=>void;
    act(()=>oldBack());
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    act(()=>oldOpen());
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.open();
    expect(v.nodes('internal-product-search-dialog').length).toBeGreaterThan(0);
    act(()=>{oldClose();oldBack();});
    expect(v.nodes('internal-product-search-dialog').length).toBeGreaterThan(0);
    v.close();
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    expect(search).not.toHaveBeenCalled();
  }finally{v.dispose();}
});

test('A-B-A session, role and terminal revoke old dialog and captured native handlers',()=>{
  const search=jest.fn();mockClient(search);
  const original=session(),v=render(original);
  try {
    v.open();
    const oldClose=v.button('internal-product-search-close').props.onPress as ()=>void;
    const oldOpen=v.button('internal-product-search-open').props.onPress as ()=>void;
    v.update({...original,accessToken:'TOKEN_B'});
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.update(original);
    act(()=>{oldClose();oldOpen();});
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.open();
    const nextClose=v.button('internal-product-search-close').props.onPress as ()=>void;
    v.update(original,store,'cbe0b029-29cc-480a-8c2e-60c05a684f35');
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    act(()=>nextClose());
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    expect(search).not.toHaveBeenCalled();
  }finally{v.dispose();}
});

test('unmounting dialog while a read-only GET is pending loses stale result',async ()=>{
  let resolve!:(value:ReturnType<typeof response>)=>void;
  const pending=new Promise<ReturnType<typeof response>>(r=>{resolve=r;});
  const search=jest.fn().mockReturnValueOnce(pending)
    .mockResolvedValueOnce(response([product]));
  mockClient(search);
  const v=render();
  try {
    v.open();
    v.type('Elma');
    act(()=>v.button('internal-terminal-search-submit').props.onPress());
    expect(search).toHaveBeenCalledTimes(1);
    v.close();
    v.open();
    await act(async()=>{resolve(response([product]));await pending;});
    expect(v.nodes('internal-terminal-search-item-'+productId)).toHaveLength(0);
    expect(v.nodes('internal-terminal-search-input').length).toBeGreaterThan(0);
    expect(search).toHaveBeenCalledTimes(1);
  }finally{v.dispose();}
});

test.each<AppStateStatus|null>(['background','inactive','unknown',null])(
  'initial %s blocks search launcher and retained press', state=>{
    AppState.currentState=state;
    const search=jest.fn();mockClient(search);
    const v=render();
    try{
      expect(v.button('internal-product-search-open').props.disabled).toBe(true);
      v.open();
      expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
      expect(search).not.toHaveBeenCalled();
    }finally{v.dispose();}
  },
);

test('foreground edges revoke previous launcher and close callbacks without auto-opening',()=>{
  const handlers=new Set<(state:AppStateStatus)=>void>();
  jest.spyOn(AppState,'addEventListener').mockImplementation((_name,listener)=>{
    handlers.add(listener);return {remove:()=>{handlers.delete(listener);}};
  });
  const emit=(state:AppStateStatus)=>act(()=>{
    AppState.currentState=state;
    for(const handler of [...handlers])handler(state);
  });
  const search=jest.fn();mockClient(search);
  const v=render();
  try{
    const oldOpen=v.button('internal-product-search-open').props.onPress;
    AppState.currentState='background';
    act(()=>oldOpen());
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    emit('background');emit('active');
    act(()=>oldOpen());
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.open();
    expect(v.nodes('internal-product-search-dialog').length).toBeGreaterThan(0);
    const oldClose=v.button('internal-product-search-close').props.onPress;
    emit('inactive');emit('active');
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.open();
    act(()=>oldClose());
    expect(v.nodes('internal-product-search-dialog').length).toBeGreaterThan(0);
    expect(search).not.toHaveBeenCalled();
  }finally{v.dispose();}
  expect(handlers.size).toBe(0);
});

test('background before AppState dismissal blocks Enter and late GET cannot repopulate reopened modal',async()=>{
  let resolve!:(value:ReturnType<typeof response>)=>void;
  const pending=new Promise<ReturnType<typeof response>>(r=>{resolve=r;});
  const search=jest.fn().mockReturnValueOnce(pending);
  mockClient(search);
  const handlers=new Set<(state:AppStateStatus)=>void>();
  jest.spyOn(AppState,'addEventListener').mockImplementation((_name,listener)=>{
    handlers.add(listener);return {remove:()=>{handlers.delete(listener);}};
  });
  const emit=(state:AppStateStatus)=>act(()=>{
    AppState.currentState=state;
    for(const handler of [...handlers])handler(state);
  });
  const v=render();
  try{
    v.open();v.type('Elma');
    const enter=v.nodes('internal-terminal-search-input')
      .find(n=>typeof n.props.onSubmitEditing==='function')!.props.onSubmitEditing;
    AppState.currentState='inactive';
    act(()=>enter());
    expect(search).not.toHaveBeenCalled();
    AppState.currentState='active';
    act(()=>enter());
    expect(search).toHaveBeenCalledTimes(1);
    emit('background');emit('active');
    expect(v.nodes('internal-product-search-dialog')).toHaveLength(0);
    v.open();
    await act(async()=>{resolve(response([product]));await pending;});
    expect(v.nodes('internal-terminal-search-item-'+productId)).toHaveLength(0);
    act(()=>enter());
    expect(search).toHaveBeenCalledTimes(1);
  }finally{v.dispose();}
});
