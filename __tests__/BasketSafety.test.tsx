import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import IdentityDraftPanel from '../src/features/catalog/IdentityDraftPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const palette = getPosPalette('light');
const line = {barcode: '0869000000001', stockCode: 'SKU-1', description: 'Ürün', quantity: 2};
const changed = {...line, quantity: 3};
const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const session: PosSessionSnapshot = {
  accessToken: 'jwt-test',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
  }]},
};
const store: PosStoreSelection = {merchantId, storeId, merchantName: 'Market', storeName: 'Merkez'};
const snapshot = {
  draftId: '7824fb0d-f924-491d-9c75-92c546fbb936',
  merchantId, storeId, terminalId,
  version: 1, status: 'UNPRICED', items: [line], updatedAt: '2026-11-21T12:00:00Z',
};

test('clear requires two explicit actions, cancellation and changed-cart confirmation invalidation', () => {
  const onClear = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  function render(lines: typeof line[]) {
    return <CatalogPanel palette={palette} baseUrl="https://pos.example.test"
      session={session} selectedStore={store} lines={lines}
      onClear={onClear} onAdd={jest.fn()} onBatchAdd={jest.fn()} onQuantity={jest.fn()}
      onReplace={jest.fn()} />;
  }
  act(() => {renderer = ReactTestRenderer.create(render([line]));});
  const click = (id: string) => {
    const candidate = renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function');
    expect(candidate).toBeDefined();
    act(() => candidate!.props.onPress());
  };
  click('basket-clear');
  expect(onClear).not.toHaveBeenCalled();
  expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'}).length).toBeGreaterThan(0);
  click('basket-clear-cancel');
  expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'})).toHaveLength(0);

  click('basket-clear');
  act(() => {renderer.update(render([changed]));});
  // An obsolete confirmation must not clear a modified quantity.
  click('basket-clear');
  expect(onClear).not.toHaveBeenCalled();
  click('basket-clear');
  expect(onClear).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});

test('in-flight restore never overwrites newly scanned or edited local products', async () => {
  let resolve!: (value: typeof snapshot) => void;
  const pending = new Promise<typeof snapshot>(done => {resolve = done;});
  const recentIdentityDraft = jest.fn().mockReturnValue(pending);
  jest.mocked(createPosApiClient).mockReturnValue({
    recentIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onReplace = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const render = (lines: typeof line[]) => <IdentityDraftPanel
    palette={palette} baseUrl="https://pos.example.test"
    session={session} store={store} terminalId={terminalId}
    lines={lines} onReplace={onReplace} />;
  act(() => {renderer = ReactTestRenderer.create(render([line]));});
  const restore = () => {
    const button = renderer.root.findAllByProps({testID: 'identity-draft-restore'})
      .find(node => typeof node.props.onPress === 'function');
    expect(button).toBeDefined();
    return button!;
  };
  act(() => {restore().props.onPress();});
  expect(recentIdentityDraft).not.toHaveBeenCalled();
  act(() => {restore().props.onPress();});
  expect(recentIdentityDraft).toHaveBeenCalledTimes(1);

  act(() => {renderer.update(render([changed]));});
  await act(async () => {resolve(snapshot); await pending;});
  expect(onReplace).not.toHaveBeenCalled();
  const notice = renderer.root.findByProps({testID: 'identity-draft-notice'});
  expect(JSON.stringify(notice.props.children)).toContain('geri yükleme iptal edildi');
  act(() => renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: old basket clear/cancel events cannot affect a reopened identical confirmation',
  scheme => {
    const onClear = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const props = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, selectedStore: store, lines: [line],
      onClear, onAdd: jest.fn(), onBatchAdd: jest.fn(),
      onQuantity: jest.fn(), onReplace: jest.fn(),
    };
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      // Initial double press before a React commit is only an intent request.
      const initialPress = button('basket-clear').props.onPress;
      act(() => {initialPress(); initialPress();});
      expect(onClear).not.toHaveBeenCalled();
      const staleConfirm = button('basket-clear').props.onPress;
      const staleCancel = button('basket-clear-cancel').props.onPress;
      act(() => {button('basket-clear-cancel').props.onPress();});
      expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'}))
        .toHaveLength(0);

      act(() => {button('basket-clear').props.onPress();});
      expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'}).length)
        .toBeGreaterThan(0);
      // Old callbacks were created for a prior intent with identical lines.
      act(() => {staleConfirm(); staleCancel();});
      expect(onClear).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'}).length)
        .toBeGreaterThan(0);

      const currentConfirm = button('basket-clear').props.onPress;
      act(() => {currentConfirm(); currentConfirm();});
      expect(onClear).toHaveBeenCalledTimes(1);
      expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'}))
        .toHaveLength(0);
    } finally {act(() => renderer.unmount());}
  },
);

test('old clear confirmation cannot clear after the basket changes', () => {
  const onClear = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const props = {
    palette, baseUrl: 'https://pos.example.test',
    session, selectedStore: store, lines: [line],
    onClear, onAdd: jest.fn(), onBatchAdd: jest.fn(),
    onQuantity: jest.fn(), onReplace: jest.fn(),
  };
  act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!;
  try {
    act(() => {button('basket-clear').props.onPress();});
    const staleConfirm = button('basket-clear').props.onPress;
    act(() => {renderer.update(<CatalogPanel {...props} lines={[changed]}/>);});
    act(() => {staleConfirm();});
    expect(onClear).not.toHaveBeenCalled();
    expect(renderer.root.findAllByProps({testID: 'basket-clear-warning'})).toHaveLength(0);
  } finally {act(() => renderer.unmount());}
});

test.each(['light', 'dark'] as const)(
  '%s: retired first clear press cannot reopen or replace a newer confirmation',
  scheme => {
    const onClear=jest.fn();
    const original=[line];
    const props={
      palette:getPosPalette(scheme),baseUrl:'https://pos.example.test',
      session,selectedStore:store,lines:original,
      onClear,onAdd:jest.fn(),onBatchAdd:jest.fn(),onQuantity:jest.fn(),onReplace:jest.fn(),
    };
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    act(()=>{renderer=ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const press=(id:string)=>renderer.root.findAllByProps({testID:id})
      .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
    const warnings=()=>renderer.root.findAllByProps({testID:'basket-clear-warning'});
    try{
      const first=press('basket-clear');
      act(()=>{first();first();});
      expect(warnings().length).toBeGreaterThan(0);
      act(()=>press('basket-clear-cancel')());
      act(()=>first());
      expect(warnings()).toHaveLength(0);
      act(()=>press('basket-clear')());
      const currentConfirm=press('basket-clear');
      act(()=>first());
      act(()=>currentConfirm());
      expect(onClear).toHaveBeenCalledTimes(1);
      expect(warnings()).toHaveLength(0);

      const beforeChange=press('basket-clear');
      act(()=>renderer.update(<CatalogPanel {...props} lines={[changed]}/>));
      act(()=>renderer.update(<CatalogPanel {...props}/>));
      act(()=>beforeChange());
      expect(warnings()).toHaveLength(0);
      expect(onClear).toHaveBeenCalledTimes(1);
      act(()=>press('basket-clear')());
      act(()=>press('basket-clear')());
      expect(onClear).toHaveBeenCalledTimes(2);
    }finally{act(()=>renderer.unmount());}
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
