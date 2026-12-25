import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const otherStoreId = 'e0bb50f6-29b6-4c1a-ad87-7fb8adcda67f';
const barcode = '0869000000001';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_ONLY', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'M'},
      {id: otherStoreId, name: 'Şube', code: 'S'}],
  }]},
};
const store: PosStoreSelection = {merchantId, storeId, merchantName: 'Market', storeName: 'Merkez'};
const line = {barcode, stockCode: 'SKU-01', description: 'Süt', quantity: 3};

test.each(['light', 'dark'] as const)(
  '%s: old quantity controls cannot change replaced or re-added identity row',
  scheme => {
    const onQuantity = jest.fn();
    const props = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, selectedStore: store, lines: [line],
      onAdd: jest.fn(), onBatchAdd: jest.fn(), onQuantity,
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const action = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      const oldPlus = action('basket-plus-' + barcode).props.onPress;
      const oldMinus = action('basket-minus-' + barcode).props.onPress;
      const oldRemove = action('basket-remove-' + barcode).props.onPress;
      const oldApply = action('basket-qty-apply-' + barcode).props.onPress;
      act(() => {oldPlus();});
      expect(onQuantity).toHaveBeenLastCalledWith(barcode, 4);
      expect(onQuantity).toHaveBeenCalledTimes(1);

      // Parent applied a new immutable line. Old Pressables must do nothing.
      const newer = {...line, quantity: 4};
      act(() => {renderer.update(<CatalogPanel {...props} lines={[newer]}/>);});
      act(() => {oldPlus(); oldMinus(); oldRemove(); oldApply();});
      expect(onQuantity).toHaveBeenCalledTimes(1);
      act(() => {action('basket-minus-' + barcode).props.onPress();});
      expect(onQuantity).toHaveBeenLastCalledWith(barcode, 3);
      expect(onQuantity).toHaveBeenCalledTimes(2);

      // Remove/re-add can have identical count and values, but not identity.
      act(() => {renderer.update(<CatalogPanel {...props} lines={[]}/>);});
      act(() => {renderer.update(<CatalogPanel {...props} lines={[{...line}]}/>);});
      act(() => {oldRemove(); oldPlus();});
      expect(onQuantity).toHaveBeenCalledTimes(2);
      act(() => {action('basket-remove-' + barcode).props.onPress();});
      expect(onQuantity).toHaveBeenLastCalledWith(barcode, 0);
      expect(onQuantity).toHaveBeenCalledTimes(3);
    } finally {act(() => renderer.unmount());}
  },
);

test('old quantity controls cannot cross authenticated store and session scope', () => {
  const onQuantity = jest.fn();
  const props = {
    palette: getPosPalette('light'), baseUrl: 'https://pos.example.test',
    session, selectedStore: store, lines: [line],
    onAdd: jest.fn(), onBatchAdd: jest.fn(), onQuantity,
    onClear: jest.fn(), onReplace: jest.fn(),
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
  try {
    const oldPlus = renderer.root.findAllByProps({testID: 'basket-plus-' + barcode})
      .find(node => typeof node.props.onPress === 'function')!.props.onPress;
    act(() => {renderer.update(
      <CatalogPanel {...props} selectedStore={{...store, storeId: otherStoreId}}/>,
    );});
    act(() => {oldPlus();});
    expect(onQuantity).not.toHaveBeenCalled();
    act(() => {renderer.update(<CatalogPanel {...props} session={null} selectedStore={null}/>);});
    act(() => {oldPlus();});
    expect(onQuantity).not.toHaveBeenCalled();
  } finally {act(() => renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: A-B-A reuse of the same session and row must not revive old quantity controls',
  scheme => {
    const onQuantity = jest.fn();
    const props = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, selectedStore: store, lines: [line],
      onAdd: jest.fn(), onBatchAdd: jest.fn(), onQuantity,
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const action = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      const oldPlus = action('basket-plus-' + barcode).props.onPress;
      const oldRemove = action('basket-remove-' + barcode).props.onPress;
      const oldApply = action('basket-qty-apply-' + barcode).props.onPress;

      // One mounted screen: A -> B -> A with exactly the same session, URL,
      // store and immutable basket row references. Value equality is insufficient.
      act(() => {renderer.update(
        <CatalogPanel {...props} baseUrl="https://other.example.test"/>,
      );});
      act(() => {renderer.update(<CatalogPanel {...props}/>);});

      act(() => {oldPlus(); oldRemove(); oldApply();});
      expect(onQuantity).not.toHaveBeenCalled();
      act(() => {action('basket-plus-' + barcode).props.onPress();});
      expect(onQuantity).toHaveBeenCalledTimes(1);
      expect(onQuantity).toHaveBeenLastCalledWith(barcode, 4);
    } finally {act(() => renderer.unmount());}
  },
);

test('an open quantity keypad is retired across origin A-B-A, including new confirm',()=>{
  const onQuantity=jest.fn();
  const props={
    palette:getPosPalette('light'),baseUrl:'https://pos.example.test',
    session,selectedStore:store,lines:[line],
    onAdd:jest.fn(),onBatchAdd:jest.fn(),onQuantity,
    onClear:jest.fn(),onReplace:jest.fn(),
  };
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<CatalogPanel {...props}/>);});
  const press=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  const prefix='basket-qty-keypad-',key='basket-qty-key-'+barcode+'-';
  try {
    act(()=>press(prefix+'open-'+barcode)());
    act(()=>press(key+'9')());
    const stale=press(prefix+'confirm-'+barcode);
    act(()=>{renderer.update(<CatalogPanel {...props} baseUrl="https://other.example.test"/>);});
    act(()=>{renderer.update(<CatalogPanel {...props}/>);});
    act(()=>stale());
    expect(onQuantity).not.toHaveBeenCalled();
    expect(renderer.root.findAllByProps({testID:prefix+barcode})).toHaveLength(0);
    expect(renderer.root.findByProps({testID:'basket-qty-input-'+barcode}).props.value).toBe('3');
    act(()=>press(prefix+'open-'+barcode)());
    act(()=>press(key+'8')());
    act(()=>press(prefix+'confirm-'+barcode)());
    expect(onQuantity.mock.calls).toEqual([[barcode,8]]);
  }finally{act(()=>renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s hidden and restored basket rows reject stale quantity/remove controls', scheme => {
    const onQuantity = jest.fn();
    const props = {palette:getPosPalette(scheme),baseUrl:'https://pos.example.test',
      session,selectedStore:store,lines:[line],onAdd:jest.fn(),onBatchAdd:jest.fn(),
      onQuantity,onClear:jest.fn(),onReplace:jest.fn()};
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const action = (id:string) => renderer.root.findAllByProps({testID:id})
      .find(node => typeof node.props.onPress === 'function')!.props.onPress;
    const search = () => renderer.root.findByProps({testID:'basket-search-input'}).props.onChangeText;
    try {
      const oldRemove = action('basket-remove-' + barcode);
      const oldPlus = action('basket-plus-' + barcode);
      act(() => {search()('no matching row'); oldRemove(); oldPlus();});
      expect(onQuantity).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID:'basket-line-' + barcode})).toHaveLength(0);
      act(() => {search()('');});
      act(() => {oldRemove(); oldPlus();});
      expect(onQuantity).not.toHaveBeenCalled();
      const nextRemove = action('basket-remove-' + barcode);
      act(() => {const change=search(); change('no matching row'); change(''); nextRemove();});
      expect(onQuantity).not.toHaveBeenCalled();
      act(() => {action('basket-remove-' + barcode)();});
      expect(onQuantity.mock.calls).toEqual([[barcode,0]]);
    } finally {act(() => renderer.unmount());}
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
