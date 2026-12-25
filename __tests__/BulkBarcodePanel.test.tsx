import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import BulkBarcodePanel from '../src/features/catalog/BulkBarcodePanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, type CatalogIdentityItem} from '../src/infrastructure/http/PosApiClient';
import type {CatalogDraftLine} from '../src/features/catalog/catalogDraftModel';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId='3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const apple:CatalogIdentityItem={
  barcode:'8690000000012',stockCode:'SKU-12',description:'Elma',
};
const milk:CatalogIdentityItem={
  barcode:'8690000000013',stockCode:'SKU-13',description:'Süt',
};
const session:PosSessionSnapshot={
  accessToken:'valid-cashier-jwt',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Kasiyer'},
  context:{userId,merchants:[{id:merchantId,name:'Market',role:'CASHIER',
    stores:[{id:storeId,name:'Merkez',code:'ST1'}]}]},
};
const store:PosStoreSelection={
  merchantId,storeId,merchantName:'Market',storeName:'Merkez',
};
const roster=[apple,milk];
const apiSuccess=jest.fn().mockImplementation(({barcode}:{barcode:string})=>
  Promise.resolve({status:'FOUND',item:roster.find(x=>x.barcode===barcode) ?? null}));

function mount(onBatchAdd=jest.fn(),initial:readonly CatalogDraftLine[]=[],
  scheme:'light'|'dark'='light') {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const element=(data:PosSessionSnapshot,lines:readonly CatalogDraftLine[])=>(
    <BulkBarcodePanel palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
      session={data} store={store} terminalId={terminalId} lines={lines}
      onBatchAdd={onBatchAdd}/>
  );
  act(()=>{renderer=ReactTestRenderer.create(element(session,initial));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!;
  const edit=(text:string)=>act(()=>renderer.root.findByProps({
    testID:'catalog-batch-input',
  }).props.onChangeText(text));
  return {renderer,button,edit,update:(data:PosSessionSnapshot,lines:readonly CatalogDraftLine[])=>
    act(()=>renderer.update(element(data,lines)))};
}

test('verified batch requires explicit preview and second server verification',async()=>{
  apiSuccess.mockClear();
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog:apiSuccess,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();
  const view=mount(onBatchAdd);
  view.edit([apple.barcode,milk.barcode,apple.barcode].join('\n'));
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  expect(apiSuccess).toHaveBeenCalledTimes(2);
  expect(onBatchAdd).not.toHaveBeenCalled();
  const summary=view.renderer.root.findByProps({
    testID:'catalog-batch-summary',
  }).props.children;
  expect(summary).toContain('Barkod: 3');
  expect(summary).toContain('Yeni ürün: 2');
  await act(async()=>{view.button('catalog-batch-apply').props.onPress();});
  expect(apiSuccess).toHaveBeenCalledTimes(4);
  expect(onBatchAdd).toHaveBeenCalledTimes(1);
  expect(onBatchAdd).toHaveBeenCalledWith([apple,milk,apple]);
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-preview'}))
    .toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('invalid multiline input does not send any lookup or change basket',async()=>{
  const lookupCatalog=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();
  const view=mount(onBatchAdd);
  view.edit(apple.barcode+'\n../secret');
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  expect(lookupCatalog).not.toHaveBeenCalled();
  expect(onBatchAdd).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-preview'}))
    .toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('one UNKNOWN or wrong-barcode lookup prevents all additions',async()=>{
  const lookupCatalog=jest.fn().mockImplementation(({barcode}:{barcode:string})=>
    Promise.resolve(barcode===milk.barcode
      ? {status:'UNKNOWN',item:null} : {status:'FOUND',item:apple}));
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();
  const view=mount(onBatchAdd);
  view.edit(apple.barcode+'\n'+milk.barcode);
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  expect(lookupCatalog).toHaveBeenCalledTimes(2);
  expect(onBatchAdd).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-preview'}))
    .toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('basket or same-token merchant-role context change invalidates preview',async()=>{
  const lookupCatalog=jest.fn().mockResolvedValue({
    status:'FOUND',item:apple,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();
  const view=mount(onBatchAdd);
  view.edit(apple.barcode);
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-apply'}).length)
    .toBeGreaterThan(0);
  view.update(session,[{...apple,quantity:1}]);
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-apply'}))
    .toHaveLength(0);
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  view.update({...session,context:{...session.context,merchants:[]}},
    [{...apple,quantity:1}]);
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-panel'}))
    .toHaveLength(0);
  expect(onBatchAdd).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('final lookup conflict rejects atomic apply and never retries',async()=>{
  const lookupCatalog=jest.fn()
    .mockResolvedValueOnce({status:'FOUND',item:apple})
    .mockResolvedValueOnce({status:'FOUND',item:{...apple,stockCode:'OTHER'}});
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();
  const view=mount(onBatchAdd);
  view.edit(apple.barcode);
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  await act(async()=>{view.button('catalog-batch-apply').props.onPress();});
  expect(lookupCatalog).toHaveBeenCalledTimes(2);
  expect(onBatchAdd).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'catalog-batch-preview'}))
    .toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('double final confirmation calls the batch reducer only once',async()=>{
  const lookupCatalog=jest.fn().mockResolvedValue({status:'FOUND',item:apple});
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();
  const view=mount(onBatchAdd);
  view.edit(apple.barcode);
  await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
  await act(async()=>{
    const apply=view.button('catalog-batch-apply');
    apply.props.onPress();
    apply.props.onPress();
  });
  expect(lookupCatalog).toHaveBeenCalledTimes(2);
  expect(onBatchAdd).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('background clears unconfirmed batch and does not auto-submit',async()=>{
  let change: ((state:'active'|'background')=>void)|undefined;
  const listen=jest.spyOn(AppState,'addEventListener').mockImplementation((_type,handler)=>{
    change=handler as (state:'active'|'background')=>void;
    return {remove:jest.fn()} as ReturnType<typeof AppState.addEventListener>;
  });
  try {
    const lookupCatalog=jest.fn().mockResolvedValue({status:'FOUND',item:apple});
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onBatchAdd=jest.fn();
    const view=mount(onBatchAdd);
    view.edit(apple.barcode);
    await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
    act(()=>change?.('background'));
    expect(view.renderer.root.findAllByProps({testID:'catalog-batch-apply'}))
      .toHaveLength(0);
    expect(view.renderer.root.findByProps({testID:'catalog-batch-input'}).props.value)
      .toBe('');
    act(()=>change?.('active'));
    expect(onBatchAdd).not.toHaveBeenCalled();
    act(()=>view.renderer.unmount());
  } finally {listen.mockRestore();}
});


test.each(['light', 'dark'] as const)(
  '%s: old batch approval/cancel cannot consume reopened or replaced preview',
  async scheme => {
    const lookupCatalog=jest.fn().mockImplementation(({barcode}:{barcode:string}) =>
      Promise.resolve({status:'FOUND',item:roster.find(x=>x.barcode===barcode)}));
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onBatchAdd=jest.fn();
    // RN's default Jest AppState mock may return undefined. The tested
    // component needs a real subscription-shaped cleanup contract.
    const appStateListener=jest.spyOn(AppState,'addEventListener')
      .mockImplementation(() => ({
        remove: jest.fn(),
      } as ReturnType<typeof AppState.addEventListener>));
    const view=mount(onBatchAdd,[],scheme);
    try {
      view.edit(apple.barcode);
      await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
      const oldApply=view.button('catalog-batch-apply').props.onPress;
      const oldCancel=view.button('catalog-batch-cancel').props.onPress;
      act(()=>{view.button('catalog-batch-cancel').props.onPress();});
      await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
      act(()=>{oldCancel(); oldApply();});
      expect(onBatchAdd).not.toHaveBeenCalled();
      expect(view.renderer.root.findAllByProps({testID:'catalog-batch-preview'}).length)
        .toBeGreaterThan(0);
      // A new barcode changes the preview target, so old handlers are inert.
      view.edit(milk.barcode);
      await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
      act(()=>{oldApply(); oldCancel();});
      expect(onBatchAdd).not.toHaveBeenCalled();
      await act(async()=>{view.button('catalog-batch-apply').props.onPress();});
      expect(onBatchAdd).toHaveBeenCalledTimes(1);
      expect(onBatchAdd).toHaveBeenCalledWith([milk]);
    } finally {
      act(()=>view.renderer.unmount());
      appStateListener.mockRestore();
    }
  },
);


test.each(['light', 'dark'] as const)(
  '%s: retained batch input and verify callbacks never use a prior JWT or origin',
  async scheme => {
    const lookupCatalog = jest.fn().mockResolvedValue({
      status: 'FOUND', item: apple,
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onBatchAdd = jest.fn();
    const appStateListener = jest.spyOn(AppState, 'addEventListener')
      .mockImplementation(() => ({remove: jest.fn()} as ReturnType<typeof AppState.addEventListener>));
    const props = {
      palette: getPosPalette(scheme), store, terminalId,
      lines: [] as readonly CatalogDraftLine[], onBatchAdd,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <BulkBarcodePanel {...props} session={session}
        baseUrl="https://old.example.test"/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const input = () => renderer.root.findByProps({testID: 'catalog-batch-input'});
    try {
      act(() => {input().props.onChangeText(apple.barcode);});
      const staleEdit = input().props.onChangeText;
      const staleVerify = button('catalog-batch-verify').props.onPress;
      act(() => {renderer.update(<BulkBarcodePanel {...props}
        session={{...session, accessToken: 'NEW_JWT'}}
        baseUrl="https://new.example.test"/>);});
      await act(async () => {staleEdit(milk.barcode); staleVerify();});
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(input().props.value).toBe(apple.barcode);
      act(() => {input().props.onChangeText(apple.barcode);});
      await act(async () => {button('catalog-batch-verify').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken: 'NEW_JWT', merchantId, storeId, terminalId, barcode: apple.barcode,
      });
      expect(onBatchAdd).not.toHaveBeenCalled();
    } finally {
      act(() => renderer.unmount());
      appStateListener.mockRestore();
    }
  },
);


test.each(['light', 'dark'] as const)(
  '%s: old preview cancellation and rejected verification cannot affect replacement scope',
  async scheme => {
    let rejectOld!: (error: Error) => void;
    const pendingOld = new Promise<never>((_resolve, reject) => {
      rejectOld = reject;
    });
    const lookupCatalog = jest.fn()
      .mockImplementationOnce(() => pendingOld)
      .mockResolvedValue({status: 'FOUND', item: apple});
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const appStateListener = jest.spyOn(AppState, 'addEventListener')
      .mockImplementation(() => ({
        remove: jest.fn(),
      } as ReturnType<typeof AppState.addEventListener>));
    const props = {
      palette: getPosPalette(scheme), store, terminalId,
      lines: [] as readonly CatalogDraftLine[], onBatchAdd: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <BulkBarcodePanel {...props} session={session}
        baseUrl="https://old-pos.example.test"/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const input = () => renderer.root.findByProps({testID: 'catalog-batch-input'});
    try {
      act(() => {input().props.onChangeText(apple.barcode);});
      let oldRequest!: Promise<void>;
      act(() => {
        oldRequest = button('catalog-batch-verify').props.onPress();
      });
      act(() => {renderer.update(<BulkBarcodePanel {...props}
        session={{...session, accessToken: 'NEW_JWT'}}
        baseUrl="https://new-pos.example.test"/>);});
      await act(async () => {rejectOld(new Error('old request failed')); await oldRequest;});
      expect(renderer.root.findAllByProps({testID: 'catalog-batch-notice'}))
        .toHaveLength(0);
      act(() => {input().props.onChangeText(apple.barcode);});
      await act(async () => {button('catalog-batch-verify').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      const oldCancel = button('catalog-batch-cancel').props.onPress;
      act(() => {renderer.update(<BulkBarcodePanel {...props}
        session={{...session, accessToken: 'FINAL_JWT'}}
        baseUrl="https://final-pos.example.test"/>);});
      act(() => {oldCancel();});
      expect(renderer.root.findAllByProps({testID: 'catalog-batch-notice'}))
        .toHaveLength(0);
      act(() => {input().props.onChangeText(apple.barcode);});
      await act(async () => {button('catalog-batch-verify').props.onPress();});
      act(() => {button('catalog-batch-cancel').props.onPress();});
      expect(renderer.root.findAllByProps({testID: 'catalog-batch-preview'}))
        .toHaveLength(0);
      expect(renderer.root.findByProps({
        testID: 'catalog-batch-notice',
      }).props.children).toContain('iptal');
      expect(props.onBatchAdd).not.toHaveBeenCalled();
    } finally {
      act(() => renderer.unmount());
      appStateListener.mockRestore();
    }
  },
);

function listenDuringBatchPreview() {
  return jest.spyOn(AppState, 'addEventListener').mockImplementation(() =>
    ({remove: jest.fn()} as ReturnType<typeof AppState.addEventListener>));
}

test.each(['light','dark'] as const)(
  '%s batch correction removes every scan of one product and retires the old approval',
  async scheme => {
    const subscription = listenDuringBatchPreview();
    apiSuccess.mockClear();
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog: apiSuccess,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const original = [{...apple,quantity:4}];
    const add = jest.fn();
    const v = mount(add,original,scheme);
    const value = () => v.renderer.root.findByProps({testID:'catalog-batch-input'}).props.value;
    const verify = () => v.button('catalog-batch-verify').props.onPress;
    try {
      v.edit([apple.barcode,milk.barcode,apple.barcode].join('\n'));
      const oldVerify = verify();
      await act(async () => {oldVerify();});
      const ui = JSON.stringify(v.renderer.toJSON());
      expect(ui).toContain('Sepette 4 + 2 = 6 adet');
      expect(ui).toContain('Sepette 0 + 1 = 1 adet');
      expect(ui).toContain(apple.stockCode + ' · ' + apple.barcode);
      const oldApply = v.button('catalog-batch-apply').props.onPress;
      const exclude = v.button('catalog-batch-exclude-' + apple.barcode).props.onPress;
      act(() => {exclude();});
      expect(value()).toBe(milk.barcode);
      expect(v.renderer.root.findAllByProps({testID:'catalog-batch-preview'})).toHaveLength(0);
      await act(async () => {oldVerify(); oldApply();});
      expect(apiSuccess).toHaveBeenCalledTimes(2);
      expect(add).not.toHaveBeenCalled();
      await act(async () => {verify()();});
      await act(async () => {exclude(); oldApply();});
      expect(value()).toBe(milk.barcode);
      expect(JSON.stringify(v.renderer.toJSON())).not.toContain(apple.description);
      await act(async () => {v.button('catalog-batch-apply').props.onPress();});
      expect(add).toHaveBeenCalledTimes(1);
      expect(add).toHaveBeenCalledWith([milk]);
      expect(apiSuccess).toHaveBeenCalledTimes(4);
      expect(original).toEqual([{...apple,quantity:4}]);
    } finally {
      act(() => v.renderer.unmount());
      subscription.mockRestore();
    }
  },
);

test('removing the last barcode clears approval without a new lookup or basket action', async () => {
  const subscription = listenDuringBatchPreview();
  apiSuccess.mockClear();
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog: apiSuccess,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const add = jest.fn();
  const v = mount(add);
  try {
    v.edit(apple.barcode);
    await act(async () => {v.button('catalog-batch-verify').props.onPress();});
    act(() => {v.button('catalog-batch-exclude-' + apple.barcode).props.onPress();});
    expect(v.button('catalog-batch-verify').props.disabled).toBe(true);
    expect(v.renderer.root.findAllByProps({testID:'catalog-batch-apply'})).toHaveLength(0);
    expect(apiSuccess).toHaveBeenCalledTimes(1);
    expect(add).not.toHaveBeenCalled();
  } finally {
    act(() => v.renderer.unmount());
    subscription.mockRestore();
  }
});

test.each(['light','dark'] as const)(
  '%s consumed verify cannot replay after A to B to A or discard a newer preview', async scheme => {
    const subscription = listenDuringBatchPreview();
    const lookupCatalog = jest.fn().mockResolvedValue({status:'FOUND', item:apple});
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const add = jest.fn();
    const v = mount(add,[],scheme);
    const verify = () => v.button('catalog-batch-verify').props.onPress;
    const preview = () => v.renderer.root.findAllByProps({testID:'catalog-batch-preview'});
    try {
      const empty = verify();
      v.edit(apple.barcode);
      const first = verify();
      await act(async () => {empty(); first(); first();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(preview().length).toBeGreaterThan(0);
      await act(async () => {first();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(preview().length).toBeGreaterThan(0);
      const beforeCancel = verify();
      act(() => v.button('catalog-batch-cancel').props.onPress());
      await act(async () => {beforeCancel();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(preview()).toHaveLength(0);
      const beforeEdit = verify();
      act(() => {
        const edit = v.renderer.root.findByProps({testID:'catalog-batch-input'}).props.onChangeText;
        edit(milk.barcode);
        edit(apple.barcode);
      });
      await act(async () => {beforeEdit();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      await act(async () => {verify()();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      expect(preview().length).toBeGreaterThan(0);
      await act(async () => {v.button('catalog-batch-apply').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(3);
      expect(add).toHaveBeenCalledTimes(1);
      expect(add).toHaveBeenCalledWith([apple]);
    } finally {
      act(() => v.renderer.unmount());
      subscription.mockRestore();
    }
  },
);

test('verify callback captured while busy cannot launch another read after success', async () => {
  const subscription = listenDuringBatchPreview();
  let finish!: (value: {status: string; item: CatalogIdentityItem}) => void;
  const pending = new Promise<{status: string; item: CatalogIdentityItem}>(resolve => {finish = resolve;});
  const lookupCatalog = jest.fn().mockReturnValueOnce(pending)
    .mockResolvedValue({status:'FOUND', item:apple});
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const add = jest.fn();
  const v = mount(add);
  try {
    v.edit(apple.barcode);
    act(() => {v.button('catalog-batch-verify').props.onPress();});
    expect(v.button('catalog-batch-verify').props.disabled).toBe(true);
    const disabled = v.button('catalog-batch-verify').props.onPress;
    await act(async () => {finish({status:'FOUND', item:apple}); await pending;});
    await act(async () => {disabled();});
    expect(lookupCatalog).toHaveBeenCalledTimes(1);
    expect(v.renderer.root.findAllByProps({testID:'catalog-batch-preview'}).length).toBeGreaterThan(0);
    await act(async () => {v.button('catalog-batch-apply').props.onPress();});
    expect(lookupCatalog).toHaveBeenCalledTimes(2);
    expect(add).toHaveBeenCalledTimes(1);
  } finally {
    act(() => v.renderer.unmount());
    subscription.mockRestore();
  }
});


test.each(['light','dark'] as const)(
  '%s remove one repeated exact scan preserves order, existing basket and explicit revalidation',
  async scheme => {
    const subscription = listenDuringBatchPreview();
    const zero = {...apple,barcode:'000123',stockCode:'SKU-ZERO'};
    const short = {...milk,barcode:'123',stockCode:'SKU-SHORT'};
    const lookupCatalog = jest.fn().mockImplementation(({barcode}:{barcode:string}) =>
      Promise.resolve({status:'FOUND',item:[zero,short].find(item=>item.barcode===barcode)}));
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const original = [{...zero,quantity:4}];
    const add = jest.fn();
    const v = mount(add,original,scheme);
    const value = () => v.renderer.root.findByProps({testID:'catalog-batch-input'}).props.value;
    const verify = async () => {await act(async()=>{v.button('catalog-batch-verify').props.onPress();});};
    const nodes = (testID:string) => v.renderer.root.findAllByProps({testID});
    const one = 'catalog-batch-exclude-one-'+zero.barcode;
    try {
      v.edit([zero.barcode,short.barcode,zero.barcode,zero.barcode].join('\n'));
      await verify();
      expect(JSON.stringify(v.renderer.toJSON())).toContain('Sepette 4 + 3 = 7 adet');
      expect(nodes('catalog-batch-exclude-one-'+short.barcode)).toHaveLength(0);
      const staleApply=v.button('catalog-batch-apply').props.onPress;
      const remove=v.button(one).props.onPress;
      act(()=>{remove();remove();});
      expect(value()).toBe([zero.barcode,short.barcode,zero.barcode].join('\n'));
      expect(nodes('catalog-batch-preview')).toHaveLength(0);
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      await act(async()=>{staleApply();});
      expect(add).not.toHaveBeenCalled();
      await verify();
      expect(JSON.stringify(v.renderer.toJSON())).toContain('Sepette 4 + 2 = 6 adet');
      act(()=>remove());
      expect(value()).toBe([zero.barcode,short.barcode,zero.barcode].join('\n'));
      const freshRemove=v.button(one).props.onPress;
      act(()=>freshRemove());
      expect(value()).toBe([zero.barcode,short.barcode].join('\n'));
      await verify();
      expect(nodes(one)).toHaveLength(0);
      expect(JSON.stringify(v.renderer.toJSON())).toContain('Sepette 4 + 1 = 5 adet');
      expect(lookupCatalog).toHaveBeenCalledTimes(6);
      expect(add).not.toHaveBeenCalled();
      await act(async()=>{v.button('catalog-batch-apply').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(8);
      expect(add).toHaveBeenCalledTimes(1);
      expect(add).toHaveBeenCalledWith([zero,short]);
      expect(original).toEqual([{...zero,quantity:4}]);
    } finally {
      act(()=>v.renderer.unmount());
      subscription.mockRestore();
    }
  },
);

const initialBatchAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=initialBatchAppState;});

test('unconfirmed foreground stops remaining batch lookup groups and retires old verify after resume',async()=>{
  type State=import('react-native').AppStateStatus;
  let emit!:(state:State)=>void;
  const listen=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{emit=listener;return {remove:jest.fn()};});
  const resolvers:Array<()=>void>=[];
  const lookup=jest.fn().mockImplementation(({barcode}:{barcode:string})=>new Promise(resolve=>{
    resolvers.push(()=>resolve({status:'FOUND',item:{barcode,stockCode:'SKU-'+barcode,description:'Ürün'}}));
  }));
  jest.mocked(createPosApiClient).mockReturnValue({lookupCatalog:lookup} as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();const view=mount(onBatchAdd);
  try{
    view.edit('0001\n0002\n0003\n0004');const stale=view.button('catalog-batch-verify').props.onPress;
    AppState.currentState='unknown';act(()=>stale());expect(lookup).not.toHaveBeenCalled();
    AppState.currentState='active';act(()=>stale());expect(lookup).toHaveBeenCalledTimes(3);
    AppState.currentState='unknown';await act(async()=>{resolvers.forEach(resolve=>resolve());});
    expect(lookup).toHaveBeenCalledTimes(3);expect(onBatchAdd).not.toHaveBeenCalled();
    expect(view.renderer.root.findAllByProps({testID:'catalog-batch-preview'})).toHaveLength(0);
    act(()=>emit('unknown'));act(()=>{AppState.currentState='active';emit('active');});
    act(()=>stale());expect(lookup).toHaveBeenCalledTimes(3);
    lookup.mockResolvedValue({status:'FOUND',item:apple});view.edit(apple.barcode);
    await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
    await act(async()=>{view.button('catalog-batch-apply').props.onPress();});
    expect(onBatchAdd).toHaveBeenCalledWith([apple]);expect(lookup).toHaveBeenCalledTimes(5);
  }finally{act(()=>view.renderer.unmount());listen.mockRestore();}
});

test('in-place bearer change cannot lend new credential to retained batch verify or preview',async()=>{
  const listen=jest.spyOn(AppState,'addEventListener').mockImplementation(()=>({remove:jest.fn()}));
  const actor={...session};const lookup=jest.fn().mockResolvedValue({status:'FOUND',item:apple});
  jest.mocked(createPosApiClient).mockReturnValue({lookupCatalog:lookup} as unknown as ReturnType<typeof createPosApiClient>);
  const onBatchAdd=jest.fn();const view=mount(onBatchAdd);
  try{
    view.update(actor,[]);view.edit(apple.barcode);
    const stale=view.button('catalog-batch-verify').props.onPress;actor.accessToken='FRESH_JWT';
    act(()=>stale());expect(lookup).not.toHaveBeenCalled();
    view.update(actor,[]);await act(async()=>{view.button('catalog-batch-verify').props.onPress();});
    expect(lookup).toHaveBeenCalledWith({accessToken:'FRESH_JWT',merchantId,storeId,terminalId,barcode:apple.barcode});
    const staleApply=view.button('catalog-batch-apply').props.onPress;actor.accessToken='NEXT_JWT';
    await act(async()=>{staleApply();});expect(lookup).toHaveBeenCalledTimes(1);expect(onBatchAdd).not.toHaveBeenCalled();
  }finally{act(()=>view.renderer.unmount());listen.mockRestore();}
});
