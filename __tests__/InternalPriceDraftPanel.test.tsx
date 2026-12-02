import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalPriceDraftPanel from '../src/features/catalog/InternalPriceDraftPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalPriceDraftView,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient:jest.fn(),
}));
const userId='1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId='be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId='ad9633af-c14e-4efc-bbba-2ca305a67e76';
const productId='81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const draftId='1fe1c56c-18bb-4c05-8d2c-76ba8157e6ec';
const existing:InternalPriceDraftView={
  id:draftId,merchantId,storeId,productId,currencyCode:'TRY',
  minorDigits:2,unitPriceMinor:'9007199254740993',version:'4',state:'DRAFT',
};
const revised:InternalPriceDraftView={
  ...existing,unitPriceMinor:'9007199254740995',version:'5',
};
const newDraft:InternalPriceDraftView={...existing,version:'0'};
function session(role:'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR'='OWNER'):PosSessionSnapshot {
  return {
    accessToken:'TOKEN_A',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
    user:{id:userId,displayName:'Yönetici'},
    context:{userId,merchants:[{id:merchantId,name:'Market',role,
      stores:[{id:storeId,name:'Merkez',code:'01'}]}]},
  };
}
function client(find=jest.fn(),create=jest.fn(),revise=jest.fn()){
  jest.mocked(createPosApiClient).mockReturnValue({
    findInternalPriceDraft:find,createInternalPriceDraft:create,
    reviseInternalPriceDraft:revise,getInternalPriceDraft:jest.fn(),
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(start:PosSessionSnapshot=session(),scheme:'light'|'dark'='light'){
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const onCancel=jest.fn();
  const element=(s:PosSessionSnapshot,store=storeId,
      url='https://pos.example.test')=>(
    <InternalPriceDraftPanel session={s} merchantId={merchantId} storeId={store}
      productId={productId} baseUrl={url}
      palette={getPosPalette(scheme)} onCancel={onCancel}/>
  );
  act(()=>{renderer=ReactTestRenderer.create(element(start));});
  const elements=(id:string)=>renderer.root.findAllByProps({testID:id});
  const button=(id:string)=>elements(id)
    .find(x=>typeof x.props.onPress==='function')!;
  const input=(id:string,value:string)=>act(()=>{
    renderer.root.findByProps({testID:id}).props.onChangeText(value);
  });
  const update=(s:PosSessionSnapshot,store=storeId,url='https://pos.example.test')=>
    act(()=>renderer.update(element(s,store,url)));
  return {renderer,button,elements,input,update,onCancel,
    close:()=>act(()=>renderer.unmount())};
}
test.each(['light','dark'] as const)(
  '%s OWNER can inspect only a DRAFT after explicit lookup, never a retail price',async scheme=>{
    const find=jest.fn().mockResolvedValue(existing);
    client(find);
    const view=render(session('OWNER'),scheme);
    try{
      expect(find).not.toHaveBeenCalled();
      expect(view.elements('internal-price-draft-warning').length).toBeGreaterThan(0);
      expect(JSON.stringify(view.renderer.toJSON())).toContain('ONAYSIZ TASLAK');
      expect(view.button('internal-price-draft-lookup').props.disabled).toBe(true);
      view.input('internal-price-draft-currency','TRY');
      await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
      expect(find).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,productId,currencyCode:'TRY',
      });
      expect(view.elements('internal-price-draft-version').length).toBeGreaterThan(0);
      expect(JSON.stringify(view.renderer.toJSON())).toContain('9007199254740993');
      expect(view.button('internal-price-draft-revise').props.disabled).toBe(true);
      expect(JSON.stringify(view.renderer.toJSON()))
        .not.toMatch(/Ödeme onaylandı|Satış bedeli: [0-9]|Stok: [0-9]/);
    }finally{view.close();}
  },
);
test('MANAGER can create once ONLY after scoped lookup 404 and explicit digits',async()=>{
  const find=jest.fn().mockRejectedValue(new PosApiFailure('HTTP_ERROR',404));
  const create=jest.fn().mockResolvedValue(newDraft);
  client(find,create);
  const view=render(session('MANAGER'));
  view.input('internal-price-draft-currency','TRY');
  view.input('internal-price-draft-digits','2');
  expect(view.elements('internal-price-draft-create')).toHaveLength(0);
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  expect(view.elements('internal-price-draft-create').length).toBeGreaterThan(0);
  expect(view.button('internal-price-draft-create').props.disabled).toBe(true);
  view.input('internal-price-draft-amount','9007199254740993');
  await act(async()=>{view.button('internal-price-draft-create').props.onPress();});
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith({
    accessToken:'TOKEN_A',merchantId,storeId,productId,currencyCode:'TRY',
    minorDigits:2,unitPriceMinor:'9007199254740993',
  });
  expect(view.button('internal-price-draft-revise').props.disabled).toBe(true);
  view.close();
});
test('revising DRAFT uses exact server version, not a local number',async()=>{
  const find=jest.fn().mockResolvedValue(existing),revise=jest.fn().mockResolvedValue(revised);
  client(find,jest.fn(),revise);
  const view=render();
  view.input('internal-price-draft-currency','TRY');
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  view.input('internal-price-draft-amount','9007199254740995');
  expect(view.button('internal-price-draft-revise').props.disabled).toBe(false);
  await act(async()=>{view.button('internal-price-draft-revise').props.onPress();});
  expect(revise).toHaveBeenCalledTimes(1);
  expect(revise).toHaveBeenCalledWith({
    accessToken:'TOKEN_A',merchantId,storeId,draftId,
    expectedVersion:'4',unitPriceMinor:'9007199254740995',
  });
  expect(view.button('internal-price-draft-revise').props.disabled).toBe(true);
  view.close();
});
test.each(['CASHIER','AUDITOR'] as const)(
  '%s cannot open or call manager draft UI',role=>{
    const find=jest.fn(),create=jest.fn(),revise=jest.fn();
    client(find,create,revise);
    const view=render(session(role));
    expect(view.elements('internal-price-draft-panel')).toHaveLength(0);
    expect(find).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(revise).not.toHaveBeenCalled();
    view.close();
  },
);
test('expired JWT and foreign store hide admin draft controls',()=>{
  client();
  const view=render();
  view.update(session(),'94b53896-e56a-494f-a857-eac555c43b0e');
  expect(view.elements('internal-price-draft-panel')).toHaveLength(0);
  view.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
  expect(view.elements('internal-price-draft-panel')).toHaveLength(0);
  view.close();
});
test('retained submit callback cannot duplicate unknown-result or in-flight create',async()=>{
  let complete!:(v:InternalPriceDraftView)=>void;
  const pending=new Promise<InternalPriceDraftView>(r=>{complete=r;});
  const find=jest.fn().mockRejectedValue(new PosApiFailure('HTTP_ERROR',404));
  const create=jest.fn().mockReturnValue(pending);
  client(find,create);
  const view=render();
  view.input('internal-price-draft-currency','TRY');
  view.input('internal-price-draft-digits','2');
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  view.input('internal-price-draft-amount','9007199254740993');
  const press=view.button('internal-price-draft-create').props.onPress as ()=>void;
  act(()=>{press();press();press();});
  expect(create).toHaveBeenCalledTimes(1);
  await act(async()=>{complete(newDraft);await pending;});
  expect(create).toHaveBeenCalledTimes(1);
  view.close();
});
test('A→B→A role/scope switch never displays stale server DRAFT result',async()=>{
  let complete!:(v:InternalPriceDraftView)=>void;
  const pending=new Promise<InternalPriceDraftView>(r=>{complete=r;});
  const find=jest.fn().mockReturnValue(pending);
  client(find);
  const initial=session(),view=render(initial);
  view.input('internal-price-draft-currency','TRY');
  act(()=>{view.button('internal-price-draft-lookup').props.onPress();});
  view.update({...initial,accessToken:'TOKEN_B'});
  view.update(initial);
  await act(async()=>{complete(existing);await pending;});
  expect(view.elements('internal-price-draft-version')).toHaveLength(0);
  expect(view.elements('internal-price-draft-revise')).toHaveLength(0);
  view.close();
});
test('changing bearer in place invalidates old DRAFT write even before render',async()=>{
  let complete!:(v:InternalPriceDraftView)=>void;
  const pending=new Promise<InternalPriceDraftView>(r=>{complete=r;});
  const find=jest.fn().mockResolvedValue(existing);
  const revise=jest.fn().mockReturnValue(pending);
  client(find,jest.fn(),revise);
  const live=session() as PosSessionSnapshot & {accessToken:string};
  const view=render(live);
  view.input('internal-price-draft-currency','TRY');
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  view.input('internal-price-draft-amount','9007199254740995');
  act(()=>{view.button('internal-price-draft-revise').props.onPress();});
  live.accessToken='ROTATED';
  await act(async()=>{complete(revised);await pending;});
  expect(view.elements('internal-price-draft-notice')).toHaveLength(0);
  view.close();
});
test('timeout after PATCH clears trusted draft and blocks resubmit until GET',async()=>{
  const find=jest.fn().mockResolvedValue(existing);
  const revise=jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT'));
  client(find,jest.fn(),revise);
  const view=render();
  view.input('internal-price-draft-currency','TRY');
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  view.input('internal-price-draft-amount','9007199254740995');
  await act(async()=>{view.button('internal-price-draft-revise').props.onPress();});
  expect(revise).toHaveBeenCalledTimes(1);
  expect(view.elements('internal-price-draft-revise')).toHaveLength(0);
  expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  expect(find).toHaveBeenCalledTimes(2);
  expect(view.button('internal-price-draft-revise').props.disabled).toBe(true);
  view.close();
});
test('409 stale DRAFT fails closed and only verified explicit lookup can restore it',async()=>{
  const find=jest.fn().mockResolvedValue(existing);
  const revise=jest.fn().mockRejectedValue(new PosApiFailure('HTTP_ERROR',409));
  client(find,jest.fn(),revise);
  const view=render();
  view.input('internal-price-draft-currency','TRY');
  await act(async()=>{view.button('internal-price-draft-lookup').props.onPress();});
  view.input('internal-price-draft-amount','9007199254740995');
  await act(async()=>{view.button('internal-price-draft-revise').props.onPress();});
  expect(revise).toHaveBeenCalledTimes(1);
  expect(view.elements('internal-price-draft-version')).toHaveLength(0);
  expect(JSON.stringify(view.renderer.toJSON())).toContain('başka oturumda');
  view.close();
});
