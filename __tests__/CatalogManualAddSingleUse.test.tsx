import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const barcodeA = '8690000000012';
const barcodeB = '8690000000013';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_JWT', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Test'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
};

async function mount(onAdd: jest.Mock, scheme: 'light' | 'dark') {
  const lookupCatalog = jest.fn().mockImplementation(({barcode}: {barcode: string}) =>
    Promise.resolve({status: 'FOUND', item: {
      barcode, stockCode: 'SKU-' + barcode, description: 'Doğrulanmış kimlik',
    }}));
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals: jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    }),
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(
    <CatalogPanel palette={getPosPalette(scheme)}
      baseUrl="https://pos.example.test" session={session}
      selectedStore={selectedStore} lines={[]}
      onAdd={onAdd} onBatchAdd={jest.fn()} onQuantity={jest.fn()}
      onClear={jest.fn()} onReplace={jest.fn()}/>,
  );});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!;
  await act(async () => {button('catalog-terminal-load').props.onPress();});
  act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
  const find = async (barcode: string) => {
    act(() => {
      renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.onChangeText(barcode);
    });
    await act(async () => {button('catalog-search-button').props.onPress();});
    expect(button('catalog-add-button')).toBeDefined();
  };
  return {renderer, button, find, lookupCatalog};
}

test.each(['light', 'dark'] as const)(
  '%s: repeated native add press consumes one verified identity once, new lookup works',
  async scheme => {
    const onAdd = jest.fn();
    const a = await mount(onAdd, scheme);
    try {
      await a.find(barcodeA);
      const oldAdd = a.button('catalog-add-button').props.onPress;
      act(() => {oldAdd(); oldAdd();});
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(onAdd).toHaveBeenCalledWith({
        barcode: barcodeA, stockCode: 'SKU-' + barcodeA,
        description: 'Doğrulanmış kimlik',
      });
      expect(a.renderer.root.findAllByProps({testID: 'catalog-add-button'})).toHaveLength(0);
      await a.find(barcodeB);
      act(() => {oldAdd();});
      expect(onAdd).toHaveBeenCalledTimes(1);
      act(() => {a.button('catalog-add-button').props.onPress();});
      expect(onAdd).toHaveBeenCalledTimes(2);
      expect(onAdd).toHaveBeenLastCalledWith({
        barcode: barcodeB, stockCode: 'SKU-' + barcodeB,
        description: 'Doğrulanmış kimlik',
      });
      expect(a.lookupCatalog).toHaveBeenCalledTimes(2);
    } finally {act(() => a.renderer.unmount());}
  },
);

test('failed host add remains retryable without duplicating a successful add', async () => {
  const onAdd = jest.fn().mockImplementationOnce(() => {
    throw new Error('local basket rejected');
  });
  const a = await mount(onAdd, 'light');
  try {
    await a.find(barcodeA);
    const add = a.button('catalog-add-button').props.onPress;
    act(() => {add();});
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(a.renderer.root.findAllByProps({testID: 'catalog-add-button'})).not.toHaveLength(0);
    act(() => {add(); add();});
    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(a.renderer.root.findAllByProps({testID: 'catalog-add-button'})).toHaveLength(0);
  } finally {act(() => a.renderer.unmount());}
});

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});

test('quick scan cannot auto-add late FOUND outside confirmed foreground; old Enter retires on resume',async()=>{
  type State=import('react-native').AppStateStatus;
  const listeners=new Set<(state:State)=>void>();
  const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{listeners.add(listener);return {remove:()=>{listeners.delete(listener);}};});
  const onAdd=jest.fn();const a=await mount(onAdd,'light');
  try{
    act(()=>a.button('catalog-quick-scan-toggle').props.onPress());
    const input=()=>a.renderer.root.findByProps({testID:'catalog-barcode-input'});
    act(()=>input().props.onChangeText(barcodeA));
    const oldEnter=input().props.onSubmitEditing;
    AppState.currentState='unknown';act(()=>oldEnter());expect(a.lookupCatalog).not.toHaveBeenCalled();
    AppState.currentState='active';
    let complete!:(result:unknown)=>void;
    const late=new Promise(resolve=>{complete=resolve;});a.lookupCatalog.mockReturnValueOnce(late);
    act(()=>oldEnter());expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    AppState.currentState='unknown';
    await act(async()=>{complete({status:'FOUND',item:{barcode:barcodeA,stockCode:'SKU-A',description:'A'}});await late;});
    expect(onAdd).not.toHaveBeenCalled();
    act(()=>{for(const fn of [...listeners])fn('unknown');});
    act(()=>{AppState.currentState='active';for(const fn of [...listeners])fn('active');});
    act(()=>oldEnter());expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    expect(a.button('catalog-terminal-choice-'+terminalId)).toBeDefined();
    act(()=>input().props.onChangeText(barcodeB));
    await act(async()=>{input().props.onSubmitEditing();});
    expect(a.lookupCatalog).toHaveBeenCalledTimes(2);
    expect(onAdd).toHaveBeenCalledWith({barcode:barcodeB,stockCode:'SKU-'+barcodeB,description:'Doğrulanmış kimlik'});
  }finally{act(()=>a.renderer.unmount());spy.mockRestore();}
});
