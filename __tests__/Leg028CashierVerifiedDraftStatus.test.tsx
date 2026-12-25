import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer,{act} from 'react-test-renderer';
import PosAppShell from '../src/app/PosAppShell';
import {createPosApiClient,PosApiFailure,type IdentityDraftSnapshot} from '../src/infrastructure/http/PosApiClient';

jest.mock('react-native-safe-area-context',()=>{
  const R=require('react'),N=require('react-native');
  return {SafeAreaProvider:({children}:React.PropsWithChildren)=>R.createElement(N.View,null,children),
    SafeAreaView:({children}:React.PropsWithChildren)=>R.createElement(N.View,null,children)};
});
jest.mock('../src/features/session/usePosSessionExpiry',()=>({usePosSessionExpiry:jest.fn()}));
jest.mock('../src/features/session/PosSessionPanel',()=>{
  const R=require('react'),{View,Pressable}=require('react-native');
  const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470',merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1',storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
  const auth={accessToken:'TEST_ONLY',accessTokenExpiresAt:'2099-01-01T00:00:00Z',user:{id:userId,displayName:'Kasiyer'},context:{userId,merchants:[{id:merchantId,name:'Market',role:'CASHIER',stores:[{id:storeId,name:'Merkez',code:'M'}]}]}};
  return {__esModule:true,default:({onAuthenticated,onSelect,onLocalLogout}: {onAuthenticated:(s:unknown)=>void;onSelect:(s:unknown)=>void;onLocalLogout:()=>void})=>R.createElement(View,null,
    R.createElement(Pressable,{testID:'draft-test-login',onPress:()=>onAuthenticated(auth)}),
    R.createElement(Pressable,{testID:'draft-test-select',onPress:()=>onSelect({merchantId,storeId,merchantName:'Market',storeName:'Merkez'})}),
    R.createElement(Pressable,{testID:'draft-test-logout',onPress:onLocalLogout}))};
});
jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),createPosApiClient:jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1',storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',terminalId='3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const draftId='7824fb0d-f924-491d-9c75-92c546fbb936';
const item={barcode:'0869000000001',stockCode:'SKU-1',description:'Private product'};
const saved:IdentityDraftSnapshot={draftId,merchantId,storeId,terminalId,version:1,status:'UNPRICED',items:[{...item,quantity:1}],updatedAt:'2026-12-25T10:00:00Z'};
const previous=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';jest.clearAllMocks();});
afterEach(()=>{AppState.currentState=previous;});
async function open(save=jest.fn().mockResolvedValue(saved),recent=jest.fn().mockResolvedValue(saved)){
  jest.mocked(createPosApiClient).mockReturnValue({
    ping:jest.fn().mockResolvedValue({status:'UP'}),
    eligibleTerminals:jest.fn().mockResolvedValue({terminals:[{id:terminalId,code:'POS-1'}]}),
    lookupCatalog:jest.fn().mockResolvedValue({status:'FOUND',item}),
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[{draftId,version:1,itemCount:1,status:'UNPRICED',updatedAt:saved.updatedAt}]}),
    getIdentityDraft:jest.fn().mockResolvedValue(saved),deleteIdentityDraft:jest.fn().mockResolvedValue(undefined),
    saveIdentityDraft:save,recentIdentityDraft:recent,
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<PosAppShell/>);});
  const button=(testID:string)=>renderer.root.findAllByProps({testID}).find(n=>typeof n.props.onPress==='function')!;
  const press=(testID:string)=>button(testID).props.onPress();
  act(()=>press('draft-test-login'));act(()=>press('draft-test-select'));act(()=>press('nav-operations'));
  await act(async()=>{press('catalog-terminal-load');});act(()=>press('catalog-terminal-choice-'+terminalId));
  const label=()=>renderer.root.findByProps({testID:'cashier-draft-status-label'}).props.children;
  const scan=async()=>{act(()=>renderer.root.findByProps({testID:'catalog-barcode-input'}).props.onChangeText(item.barcode));await act(async()=>{press('catalog-search-button');});act(()=>press('catalog-add-button'));};
  return {renderer,button,press,label,scan,save,recent};
}

test('Kasa actual save acknowledgement updates status, edit marks dirty, failed save unverified',async()=>{
  let resolve!:(value:IdentityDraftSnapshot)=>void;
  const pending=new Promise<IdentityDraftSnapshot>(r=>{resolve=r;});
  const save=jest.fn().mockReturnValueOnce(pending).mockRejectedValueOnce(new PosApiFailure('TIMEOUT'));
  const a=await open(save);
  try{
    expect(a.label()).toBe('BOŞ ÜRÜN LİSTESİ');await a.scan();
    expect(a.label()).toBe('GEÇİCİ ÜRÜN LİSTESİ');
    act(()=>a.press('identity-draft-save'));expect(a.label()).toBe('TASLAK DOĞRULANIYOR');
    await act(async()=>{resolve(saved);await pending;});
    expect(a.label()).toBe('KAYITLI FİYATSIZ TASLAK');
    const ref=a.renderer.root.findByProps({testID:'cashier-draft-short-reference'}).props.children;
    expect(ref).toContain('7824fb0d');expect(ref).toContain('Sürüm: 1');expect(ref).not.toContain(draftId);
    await a.scan();expect(a.label()).toBe('KAYDEDİLMEMİŞ DEĞİŞİKLİKLER');
    await act(async()=>{a.press('identity-draft-save');});expect(a.label()).toBe('TASLAK DOĞRULANAMADI');
    expect(a.renderer.root.findAllByProps({testID:'cashier-draft-short-reference'})).toHaveLength(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(a.renderer.root.findByProps({testID:'cashier-draft-sale-unstarted'}).props.children).toBe('Satış başlatılmadı · Ödeme kapalı');
  }finally{act(()=>a.renderer.unmount());}
});

test('recent restore acknowledges exact returned draft without fabricating sale; route retires reference',async()=>{
  const a=await open();
  try{
    await act(async()=>{a.press('identity-draft-restore');});
    expect(a.label()).toBe('KAYITLI FİYATSIZ TASLAK');expect(a.recent).toHaveBeenCalledTimes(1);
    expect(a.save).not.toHaveBeenCalled();
    act(()=>a.press('nav-home'));act(()=>a.press('nav-operations'));
    expect(a.label()).toBe('GEÇİCİ ÜRÜN LİSTESİ');
    expect(a.renderer.root.findAllByProps({testID:'cashier-draft-short-reference'})).toHaveLength(0);
  }finally{act(()=>a.renderer.unmount());}
});


test('history preview is not acknowledgement until explicit second authorized read, verified delete removes reference',async()=>{
  const a=await open();
  try{
    await act(async()=>{a.press('draft-history-load');});
    act(()=>a.press('draft-history-row-'+draftId));
    await act(async()=>{a.press('draft-history-confirm');});
    expect(a.label()).toBe('BOŞ ÜRÜN LİSTESİ');
    await act(async()=>{a.press('draft-history-preview-apply');});
    expect(a.label()).toBe('KAYITLI FİYATSIZ TASLAK');
    act(()=>a.press('draft-history-delete-'+draftId));
    expect(a.label()).toBe('KAYITLI FİYATSIZ TASLAK');
    await act(async()=>{a.press('draft-history-delete-confirm');});
    expect(a.label()).toBe('GEÇİCİ ÜRÜN LİSTESİ');
    expect(a.renderer.root.findAllByProps({testID:'cashier-draft-short-reference'})).toHaveLength(0);
    expect(a.save).not.toHaveBeenCalled();
  }finally{act(()=>a.renderer.unmount());}
});

test('late save cannot publish to replacement route, current basket remains local',async()=>{
  let finish!:(value:IdentityDraftSnapshot)=>void;
  const pending=new Promise<IdentityDraftSnapshot>(r=>{finish=r;});
  const a=await open(jest.fn().mockReturnValue(pending));
  try{
    await a.scan();act(()=>a.press('identity-draft-save'));
    expect(a.label()).toBe('TASLAK DOĞRULANIYOR');
    act(()=>a.press('nav-home'));act(()=>a.press('nav-operations'));
    await act(async()=>{finish(saved);await pending;});
    expect(a.label()).toBe('GEÇİCİ ÜRÜN LİSTESİ');
    expect(a.renderer.root.findAllByProps({testID:'cashier-draft-short-reference'})).toHaveLength(0);
  }finally{act(()=>a.renderer.unmount());}
});

test('pending save across foreground loss remains unverified until explicit new read',async()=>{
  type State=import('react-native').AppStateStatus;
  const listeners=new Set<(state:State)=>void>();
  const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{listeners.add(listener);return {remove:()=>{listeners.delete(listener);}};});
  let finish!:(value:IdentityDraftSnapshot)=>void;
  const pending=new Promise<IdentityDraftSnapshot>(r=>{finish=r;});
  const a=await open(jest.fn().mockReturnValue(pending));
  try{
    await a.scan();act(()=>a.press('identity-draft-save'));
    expect(a.label()).toBe('TASLAK DOĞRULANIYOR');
    act(()=>{AppState.currentState='background';for(const fn of [...listeners])fn('background');});
    act(()=>{AppState.currentState='active';for(const fn of [...listeners])fn('active');});
    await act(async()=>{finish(saved);await pending;});
    expect(a.label()).toBe('TASLAK DOĞRULANAMADI');
    expect(a.renderer.root.findAllByProps({testID:'cashier-draft-short-reference'})).toHaveLength(0);
    act(()=>a.press('identity-draft-restore'));
    await act(async()=>{a.press('identity-draft-restore');});
    expect(a.label()).toBe('KAYITLI FİYATSIZ TASLAK');
  }finally{act(()=>a.renderer.unmount());spy.mockRestore();}
});
