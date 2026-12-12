import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalProductMutationPanel from '../src/features/catalog/InternalProductMutationPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalProductAdminDetail,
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
const original:InternalProductAdminDetail={
  id:productId,merchantId,sku:'SKU-01',description:'Elma',active:true,version:3,
};
const renamed:InternalProductAdminDetail={...original,description:'Kırmızı Elma',version:4};
const archived:InternalProductAdminDetail={...original,active:false,version:4};
function session(role:'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR'='OWNER'):PosSessionSnapshot{
  return {
    accessToken:'TOKEN_A',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
    user:{id:userId,displayName:'Yönetici'},
    context:{userId,merchants:[{id:merchantId,name:'Market',role,
      stores:[{id:storeId,name:'Merkez',code:'01'}]}]},
  };
}
function client(get:jest.Mock,rename=jest.fn(),disable=jest.fn(),add=jest.fn()){
  jest.mocked(createPosApiClient).mockReturnValue({
    getInternalProductAdmin:get,renameInternalProduct:rename,disableInternalProduct:disable,
    addInternalProductBarcode:add,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial:PosSessionSnapshot=session(),theme:'light'|'dark'='light',knownBarcodes?:readonly string[]){
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const applied=jest.fn(),cancel=jest.fn();
  const element=(current:PosSessionSnapshot,store=storeId,
      url='https://pos.example.test')=>(
    <InternalProductMutationPanel
      session={current} merchantId={merchantId} storeId={store} productId={productId}
      baseUrl={url} palette={getPosPalette(theme)} knownBarcodes={knownBarcodes} onApplied={applied} onCancel={cancel}
    />
  );
  act(()=>{renderer=ReactTestRenderer.create(element(initial));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(x=>typeof x.props.onPress==='function')!;
  const elements=(id:string)=>renderer.root.findAllByProps({testID:id});
  const edit=(value:string)=>act(()=>{
    renderer.root.findByProps({testID:'internal-product-edit-description'})
      .props.onChangeText(value);
  });
  const update=(s:PosSessionSnapshot,store=storeId,
      url='https://pos.example.test')=>act(()=>renderer.update(element(s,store,url)));
  const close=()=>act(()=>renderer.unmount());
  return {renderer,applied,cancel,button,elements,edit,update,close};
}
async function load(view:ReturnType<typeof render>){
  await act(async()=>{view.button('internal-product-version-refresh').props.onPress();});
}

test.each(['light','dark'] as const)(
  '%s: manager reads server version before allowing any mutation',async scheme=>{
    const get=jest.fn().mockResolvedValue(original),rename=jest.fn(),disable=jest.fn();
    client(get,rename,disable);
    const view=render(session('MANAGER'),scheme);
    try{
      expect(get).not.toHaveBeenCalled();
      expect(rename).not.toHaveBeenCalled();
      expect(view.elements('internal-product-rename-submit')).toHaveLength(0);
      await load(view);
      expect(get).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,productId,
      });
      expect(view.elements('internal-product-current-version').length).toBeGreaterThan(0);
      expect(view.button('internal-product-rename-submit').props.disabled).toBe(true);
      expect(view.button('internal-product-disable-ask').props.disabled).toBe(false);
      expect(JSON.stringify(view.renderer.toJSON())).not.toMatch(/Fiyat: [0-9]|Stok: [0-9]|Ödeme onaylandı/);
    }finally{view.close();}
  },
);

test('verified rename sends exact old version once, then shows nonfinancial result',async()=>{
  const get=jest.fn().mockResolvedValue(original);
  const rename=jest.fn().mockResolvedValue(renamed),disable=jest.fn();
  client(get,rename,disable);
  const view=render();
  await load(view);
  view.edit('Kırmızı Elma');
  expect(view.button('internal-product-rename-submit').props.disabled).toBe(false);
  await act(async()=>{view.button('internal-product-rename-submit').props.onPress();});
  expect(rename).toHaveBeenCalledTimes(1);
  expect(rename).toHaveBeenCalledWith({
    accessToken:'TOKEN_A',merchantId,storeId,productId,
    expectedVersion:3,description:'Kırmızı Elma',
  });
  expect(view.applied).toHaveBeenCalledWith('rename');
  expect(view.elements('internal-product-mutation-notice').length).toBeGreaterThan(0);
  expect(disable).not.toHaveBeenCalled();
  view.close();
});

test('disable requires a separate confirm press, cancel blocks, no replay',async()=>{
  const get=jest.fn().mockResolvedValue(original);
  const rename=jest.fn(),disable=jest.fn().mockResolvedValue(archived);
  client(get,rename,disable);
  const view=render();
  await load(view);
  expect(view.elements('internal-product-disable-confirm')).toHaveLength(0);
  act(()=>{view.button('internal-product-disable-ask').props.onPress();});
  expect(view.elements('internal-product-disable-warning').length).toBeGreaterThan(0);
  expect(disable).not.toHaveBeenCalled();
  act(()=>{view.button('internal-product-disable-cancel').props.onPress();});
  expect(view.elements('internal-product-disable-confirm')).toHaveLength(0);
  act(()=>{view.button('internal-product-disable-ask').props.onPress();});
  await act(async()=>{view.button('internal-product-disable-confirm').props.onPress();});
  expect(disable).toHaveBeenCalledTimes(1);
  expect(disable).toHaveBeenCalledWith({
    accessToken:'TOKEN_A',merchantId,storeId,productId,expectedVersion:3,
  });
  expect(view.applied).toHaveBeenCalledWith('disable');
  expect(view.button('internal-product-disable-ask').props.disabled).toBe(true);
  expect(rename).not.toHaveBeenCalled();
  view.close();
});

test.each(['CASHIER','AUDITOR'] as const)(
  '%s never receives edit panel or can invoke a write',role=>{
    const get=jest.fn(),rename=jest.fn(),disable=jest.fn();client(get,rename,disable);
    const view=render(session(role));
    expect(view.elements('internal-product-mutation')).toHaveLength(0);
    expect(get).not.toHaveBeenCalled();
    expect(rename).not.toHaveBeenCalled();
    expect(disable).not.toHaveBeenCalled();
    view.close();
  },
);

test('foreign store and expired JWT cannot display admin UI',()=>{
  client(jest.fn());
  const view=render(session());
  view.update(session(),'12dbf59e-6c62-47ef-95eb-66b2d73ed59d');
  expect(view.elements('internal-product-mutation')).toHaveLength(0);
  view.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
  expect(view.elements('internal-product-mutation')).toHaveLength(0);
  view.close();
});

test('retained rename callback cannot double-send the same in-flight write',async()=>{
  let resolve!:(v:InternalProductAdminDetail)=>void;
  const pending=new Promise<InternalProductAdminDetail>(r=>{resolve=r;});
  const get=jest.fn().mockResolvedValue(original),rename=jest.fn().mockReturnValue(pending);
  client(get,rename);
  const view=render();
  await load(view);
  view.edit('Kırmızı Elma');
  const saved=view.button('internal-product-rename-submit').props.onPress as ()=>void;
  act(()=>{saved();saved();saved();});
  expect(rename).toHaveBeenCalledTimes(1);
  await act(async()=>{resolve(renamed);await pending;});
  expect(view.applied).toHaveBeenCalledTimes(1);
  view.close();
});

test('A→B→A token switch cannot surface old detail or grant a version',async()=>{
  let resolve!:(v:InternalProductAdminDetail)=>void;
  const pending=new Promise<InternalProductAdminDetail>(r=>{resolve=r;});
  const get=jest.fn().mockReturnValue(pending);
  client(get);
  const initial=session();
  const view=render(initial);
  act(()=>{view.button('internal-product-version-refresh').props.onPress();});
  view.update({...initial,accessToken:'TOKEN_B'});
  view.update(initial);
  await act(async()=>{resolve(original);await pending;});
  expect(view.elements('internal-product-current-version')).toHaveLength(0);
  expect(view.elements('internal-product-rename-submit')).toHaveLength(0);
  expect(view.applied).not.toHaveBeenCalled();
  view.close();
});

test('in-place bearer mutation revokes delayed rename without displaying success',async()=>{
  let resolve!:(v:InternalProductAdminDetail)=>void;
  const pending=new Promise<InternalProductAdminDetail>(r=>{resolve=r;});
  const get=jest.fn().mockResolvedValue(original),rename=jest.fn().mockReturnValue(pending);
  client(get,rename);
  const live=session() as PosSessionSnapshot & {accessToken:string};
  const view=render(live);
  await load(view);
  view.edit('Kırmızı Elma');
  act(()=>{view.button('internal-product-rename-submit').props.onPress();});
  live.accessToken='ROTATED';
  await act(async()=>{resolve(renamed);await pending;});
  expect(view.applied).not.toHaveBeenCalled();
  expect(view.elements('internal-product-mutation-notice')).toHaveLength(0);
  view.close();
});

test('timeout after PATCH locks further writes until verified server read',async()=>{
  const get=jest.fn()
    .mockResolvedValueOnce(original)
    .mockResolvedValueOnce({...original,version:4});
  const rename=jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT'));
  client(get,rename);
  const view=render();
  await load(view);
  view.edit('Kırmızı Elma');
  await act(async()=>{view.button('internal-product-rename-submit').props.onPress();});
  expect(rename).toHaveBeenCalledTimes(1);
  expect(view.elements('internal-product-rename-submit')).toHaveLength(0);
  expect(String(view.elements('internal-product-mutation-notice')[0].props.children))
    .toContain('belirsiz');
  await load(view);
  expect(get).toHaveBeenCalledTimes(2);
  expect(view.elements('internal-product-current-version').length).toBeGreaterThan(0);
  expect(view.button('internal-product-rename-submit').props.disabled).toBe(true);
  expect(view.applied).not.toHaveBeenCalled();
  view.close();
});

test('stale 409 invalidates local version until explicit verified refresh',async()=>{
  const get=jest.fn().mockResolvedValue(original);
  const rename=jest.fn().mockRejectedValue(new PosApiFailure('HTTP_ERROR',409));
  client(get,rename);
  const view=render();
  await load(view);
  view.edit('Kırmızı Elma');
  await act(async()=>{view.button('internal-product-rename-submit').props.onPress();});
  expect(String(view.elements('internal-product-mutation-notice')[0].props.children))
    .toContain('başka bir oturumda');
  expect(view.elements('internal-product-rename-submit')).toHaveLength(0);
  expect(rename).toHaveBeenCalledTimes(1);
  view.close();
});

test.each(['light','dark'] as const)(
  '%s: manager adds one additional barcode only after fetching exact product version',async theme=>{
    const get=jest.fn().mockResolvedValue(original),add=jest.fn().mockResolvedValue({
      ...original,version:4,
    });
    client(get,jest.fn(),jest.fn(),add);
    const view=render(session('MANAGER'),theme);
    try {
      expect(view.elements('internal-product-add-barcode-input')).toHaveLength(0);
      await load(view);
      expect(view.button('internal-product-add-barcode-submit').props.disabled).toBe(true);
      act(()=>view.renderer.root.findByProps({
        testID:'internal-product-add-barcode-input',
      }).props.onChangeText('0000045678'));
      expect(view.button('internal-product-add-barcode-submit').props.disabled).toBe(false);
      await act(async()=>view.button('internal-product-add-barcode-submit').props.onPress());
      expect(add).toHaveBeenCalledTimes(1);
      expect(add).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,productId,
        expectedVersion:3,barcode:'0000045678',
      });
      expect(view.applied).toHaveBeenCalledWith('barcode');
      expect(view.elements('internal-product-mutation-notice').length).toBeGreaterThan(0);
      expect(JSON.stringify(view.renderer.toJSON())).not.toContain('Fiyat:');
    } finally {view.close();}
  },
);

test('an invalid alias is blocked and native duplicate submit never sends twice',async()=>{
  let resolve!:(v:InternalProductAdminDetail)=>void;
  const pending=new Promise<InternalProductAdminDetail>(r=>{resolve=r;});
  const get=jest.fn().mockResolvedValue(original),add=jest.fn().mockReturnValue(pending);
  client(get,jest.fn(),jest.fn(),add);
  const view=render();
  try{
    await load(view);
    act(()=>view.renderer.root.findByProps({
      testID:'internal-product-add-barcode-input',
    }).props.onChangeText('not valid'));
    expect(view.button('internal-product-add-barcode-submit').props.disabled).toBe(true);
    act(()=>view.renderer.root.findByProps({
      testID:'internal-product-add-barcode-input',
    }).props.onChangeText('00000123'));
    const saved=view.button('internal-product-add-barcode-submit').props.onPress as ()=>void;
    act(()=>{saved();saved();saved();});
    expect(add).toHaveBeenCalledTimes(1);
    await act(async()=>{resolve({...original,version:4});await pending;});
    expect(view.applied).toHaveBeenCalledTimes(1);
  }finally{view.close();}
});

test('new alias 409 forces an explicit verified reload before any further write',async()=>{
  const get=jest.fn().mockResolvedValue(original);
  const add=jest.fn().mockRejectedValue(new PosApiFailure('HTTP_ERROR',409));
  client(get,jest.fn(),jest.fn(),add);
  const view=render();
  try{
    await load(view);
    act(()=>view.renderer.root.findByProps({
      testID:'internal-product-add-barcode-input',
    }).props.onChangeText('00000123'));
    await act(async()=>view.button('internal-product-add-barcode-submit').props.onPress());
    expect(add).toHaveBeenCalledTimes(1);
    expect(view.elements('internal-product-add-barcode-submit')).toHaveLength(0);
    expect(String(view.elements('internal-product-mutation-notice')[0].props.children))
      .toContain('barkod sınırı dolmuş olabilir');
    expect(add).toHaveBeenCalledTimes(1);
    await load(view);
    expect(get).toHaveBeenCalledTimes(2);
    expect(view.button('internal-product-add-barcode-submit').props.disabled).toBe(true);
  }finally{view.close();}
});

test('an old barcode submit callback cannot write after session scope changes',async()=>{
  const get=jest.fn().mockResolvedValue(original),add=jest.fn();
  client(get,jest.fn(),jest.fn(),add);
  const a=session(),view=render(a);
  try{
    await load(view);
    act(()=>view.renderer.root.findByProps({
      testID:'internal-product-add-barcode-input',
    }).props.onChangeText('00000123'));
    const saved=view.button('internal-product-add-barcode-submit').props.onPress as ()=>void;
    view.update({...a,accessToken:'TOKEN_B'});
    act(()=>saved());
    expect(add).not.toHaveBeenCalled();
    expect(view.elements('internal-product-add-barcode-submit')).toHaveLength(0);
  }finally{view.close();}
});

test.each(['light','dark'] as const)('%s: known full product cannot append but can still rename',async theme=>{
  const get=jest.fn().mockResolvedValue(original),add=jest.fn(),rename=jest.fn().mockResolvedValue(renamed);
  client(get,rename,jest.fn(),add);
  const view=render(session('MANAGER'),theme,Array.from({length:200},(_,i)=>'ALIAS-'+i));
  try{
    await load(view);
    expect(String(view.elements('internal-product-barcode-count')[0].props.children)).toContain('200 / 200');
    expect(view.elements('internal-product-barcode-limit').length).toBeGreaterThan(0);
    const input=view.renderer.root.findByProps({testID:'internal-product-add-barcode-input'});
    expect(input.props.editable).toBe(false);
    act(()=>input.props.onChangeText('NEW'));
    const button=view.button('internal-product-add-barcode-submit');
    expect(button.props.disabled).toBe(true);
    await act(async()=>button.props.onPress());
    expect(add).not.toHaveBeenCalled();
    view.edit('Kırmızı Elma');
    await act(async()=>view.button('internal-product-rename-submit').props.onPress());
    expect(rename).toHaveBeenCalledTimes(1);
  }finally{view.close();}
});

test('known duplicate is blocked while a distinct leading-zero identity still needs server CAS',async()=>{
  const get=jest.fn().mockResolvedValue(original),add=jest.fn().mockResolvedValue({...original,version:4});
  client(get,jest.fn(),jest.fn(),add);
  const view=render(session(),'light',['000123']);
  try{
    await load(view);
    const editAlias=(value:string)=>act(()=>view.renderer.root.findByProps({
      testID:'internal-product-add-barcode-input',
    }).props.onChangeText(value));
    editAlias('000123');
    expect(view.elements('internal-product-barcode-duplicate').length).toBeGreaterThan(0);
    expect(view.button('internal-product-add-barcode-submit').props.disabled).toBe(true);
    await act(async()=>view.button('internal-product-add-barcode-submit').props.onPress());
    expect(add).not.toHaveBeenCalled();
    editAlias('00123');
    expect(view.elements('internal-product-barcode-duplicate')).toHaveLength(0);
    await act(async()=>view.button('internal-product-add-barcode-submit').props.onPress());
    expect(add).toHaveBeenCalledTimes(1);
    expect(add).toHaveBeenCalledWith({accessToken:'TOKEN_A',merchantId,storeId,productId,
      expectedVersion:3,barcode:'00123'});
  }finally{view.close();}
});

test.each(['light','dark'] as const)('%s malformed rename cannot dispatch PATCH', async theme => {
  const description = 'Şeftali 🍑';
  const rename = jest.fn().mockResolvedValue({...renamed, description});
  client(jest.fn().mockResolvedValue(original), rename);
  const view = render(session(), theme);
  try {
    await load(view);
    for (const name of ['El\ud800ma', 'El\udc00ma', 'El\u009fma']) {
      view.edit(name);
      const button = view.button('internal-product-rename-submit');
      expect(button.props.disabled).toBe(true);
      await act(async () => {button.props.onPress();});
    }
    expect(rename).not.toHaveBeenCalled();
    view.edit(description);
    expect(view.button('internal-product-rename-submit').props.disabled).toBe(false);
    await act(async () => {view.button('internal-product-rename-submit').props.onPress();});
    expect(rename).toHaveBeenCalledWith({
      accessToken:'TOKEN_A',merchantId,storeId,productId,expectedVersion:3,description,
    });
  } finally {view.close();}
});
