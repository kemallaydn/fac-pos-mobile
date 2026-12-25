import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const barcode = '8690000000012';
const session: PosSessionSnapshot = {
  accessToken:'FAKE_JWT_FOR_TEST', accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId, displayName:'Test'},
  context:{userId, merchants:[{
    id:merchantId, name:'Market', role:'CASHIER',
    stores:[{id:storeId, name:'Merkez', code:'MERKEZ'}],
  }]},
};
const store: PosStoreSelection = {
  merchantId, storeId, merchantName:'Market', storeName:'Merkez',
};
function deferred<T>() {
  let resolve!: (v:T) => void;
  let reject!: (e:unknown) => void;
  const promise = new Promise<T>((ok, fail) => {resolve=ok; reject=fail;});
  return {promise,resolve,reject};
}
const result = {status:'NOT_FOUND' as const};
function fixture(scheme:'light'|'dark', lookupCatalog:jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals:jest.fn().mockResolvedValue({
      terminals:[{id:terminalId, code:'POS-01'}],
    }),
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const props={
    palette:getPosPalette(scheme),baseUrl:'https://a.example.test',
    session,selectedStore:store,lines:[] as const,
    onAdd:jest.fn(),onBatchAdd:jest.fn(),onQuantity:jest.fn(),
    onClear:jest.fn(),onReplace:jest.fn(),
  };
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<CatalogPanel {...props}/>);});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(n=>typeof n.props.onPress==='function')!;
  const duration=()=>renderer.root.findAllByProps({testID:'catalog-lookup-duration'})
    .find(n=>n.props.accessibilityRole==='text');
  const prepare=async()=>{
    await act(async()=>button('catalog-terminal-load').props.onPress());
    act(()=>button('catalog-terminal-choice-'+terminalId).props.onPress());
    act(()=>renderer.root.findByProps({testID:'catalog-barcode-input'})
      .props.onChangeText(barcode));
  };
  const lookup=async()=>{await act(async()=>button('catalog-search-button').props.onPress());};
  return {renderer,props,button,duration,prepare,lookup};
}

test.each(['light','dark'] as const)(
  '%s: manual identity-only lookup shows local duration, clears on new barcode',
  async scheme=>{
    const lookupCatalog=jest.fn().mockResolvedValue(result);
    const v=fixture(scheme,lookupCatalog);
    try{
      expect(v.duration()).toBeUndefined();
      await v.prepare();
      await v.lookup();
      const d=v.duration();
      expect(d).toBeDefined();
      expect(d!.props.accessibilityLabel).toMatch(/Son sunucu ürün sorgusu yaklaşık \d+ milisaniye/);
      expect(d!.props.accessibilityLabel).toContain('Okuyucu süresi dahil değil');
      expect(JSON.stringify(v.renderer.toJSON())).not.toContain('FAKE_JWT_FOR_TEST');
      expect(JSON.stringify(v.renderer.toJSON())).not.toContain('Ödeme onaylandı');
      act(()=>v.renderer.root.findByProps({testID:'catalog-barcode-input'})
        .props.onChangeText('8690000000013'));
      expect(v.duration()).toBeUndefined();
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
    }finally{act(()=>v.renderer.unmount());}
  },
);

test('network failure shows bounded duration but does not retry or add a product', async ()=>{
  const lookupCatalog=jest.fn().mockRejectedValue(
    new PosApiFailure('NETWORK_UNAVAILABLE'));
  const v=fixture('light',lookupCatalog);
  try{
    await v.prepare();
    // Terminal selection may clear a volatile basket. The lookup itself
    // must not trigger another clear or mutate the verified identity list.
    const clearsBeforeLookup = v.props.onClear.mock.calls.length;
    await v.lookup();
    expect(v.duration()).toBeDefined();
    expect(lookupCatalog).toHaveBeenCalledTimes(1);
    expect(v.props.onAdd).not.toHaveBeenCalled();
    expect(v.props.onClear).toHaveBeenCalledTimes(clearsBeforeLookup);
  }finally{act(()=>v.renderer.unmount());}
});

test('late stale A result cannot show duration to B or a replaced session', async ()=>{
  const deferredOld=deferred<typeof result>();
  const lookupCatalog=jest.fn().mockReturnValueOnce(deferredOld.promise)
    .mockResolvedValue(result);
  const v=fixture('dark',lookupCatalog);
  try{
    await v.prepare();
    act(()=>{v.button('catalog-search-button').props.onPress();});
    expect(v.duration()).toBeUndefined();
    act(()=>v.renderer.update(<CatalogPanel {...v.props}
      baseUrl="https://b.example.test"
      session={{...session,accessToken:'NEW_FAKE_SESSION'}}/>));
    await act(async()=>deferredOld.resolve(result));
    expect(v.duration()).toBeUndefined();
    expect(v.renderer.root.findAllByProps({testID:'catalog-found-item'}))
      .toHaveLength(0);
    expect(lookupCatalog).toHaveBeenCalledTimes(1);
  }finally{act(()=>v.renderer.unmount());}
});

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});

test('authorized successful timing samples accumulate locally, failure excluded, terminal refresh clears',async()=>{
  const lookupCatalog=jest.fn().mockResolvedValueOnce(result).mockRejectedValueOnce(new PosApiFailure('TIMEOUT')).mockResolvedValue(result);
  const v=fixture('light',lookupCatalog);
  const summary=()=>v.renderer.root.findAllByProps({testID:'catalog-lookup-summary'}).find(n=>n.props.accessibilityRole==='text');
  const type=(value:string)=>act(()=>v.renderer.root.findByProps({testID:'catalog-barcode-input'}).props.onChangeText(value));
  try{
    await v.prepare();await v.lookup();expect(summary()).toBeUndefined();
    type('8690000000013');await v.lookup();expect(summary()).toBeUndefined();
    type('8690000000014');await v.lookup();expect(summary()?.props.children).toMatch(/\(2\): p50 \d+ ms · p95 \d+ ms/);
    type('8690000000015');expect(summary()).toBeDefined();
    await act(async()=>v.button('catalog-terminal-load').props.onPress());expect(summary()).toBeUndefined();
  }finally{act(()=>v.renderer.unmount());}
});
