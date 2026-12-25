import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PriceLookupPanel from '../src/features/price-lookup/PriceLookupPanel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import * as priceLookupModel from '../src/features/price-lookup/priceLookupModel';
const {focusAuthorizedPriceLookupBarcode} = priceLookupModel;
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const userId = '14466b38-65f6-484d-9e27-11f7281b689d';
const merchantId = '672d8a91-9e31-4454-9631-e870a994c4a1';
const storeId = '155815e1-1979-4919-8eb0-a34de5c5d50f';
const terminalId = 'ba7a16a6-419c-421e-a979-1a37f14ce0dc';
const barcode = '0869000000001';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_ONLY_NEVER_RENDER_TOKEN',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'M1'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId,
  merchantName: 'Untrusted local merchant label', storeName: 'Untrusted',
};

function mount(color: 'light' | 'dark' = 'light',
  auth: PosSessionSnapshot | null = session,
  store: PosStoreSelection | null = selectedStore) {
  const eligibleTerminals = jest.fn().mockResolvedValue({
    terminals: [{id: terminalId, code: 'POS-A'}],
  });
  const lookupCatalog = jest.fn().mockResolvedValue({
    status: 'FOUND', item: {barcode, stockCode: 'SKU-01', description: 'Ürün'},
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals, lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const props = {
    palette: getPosPalette(color),
    baseUrl: 'https://pos.example.test',
    session: auth,
    selectedStore: store,
  };
  act(() => {
    renderer = ReactTestRenderer.create(<PriceLookupPanel {...props} />);
  });
  const button = (testID: string) => renderer.root.findAllByProps({testID})
    .find(node => typeof node.props.onPress === 'function');
  return {renderer, props, button, eligibleTerminals, lookupCatalog};
}

test('local focus helper invokes only a supplied input for an authorized focus request', () => {
  const focus = jest.fn();
  const input = {focus};
  expect(focusAuthorizedPriceLookupBarcode(false, input)).toBe(false);
  expect(focusAuthorizedPriceLookupBarcode(true, null)).toBe(false);
  expect(focusAuthorizedPriceLookupBarcode(true, undefined)).toBe(false);
  expect(focus).not.toHaveBeenCalled();
  expect(focusAuthorizedPriceLookupBarcode(true, input)).toBe(true);
  expect(focus).toHaveBeenCalledTimes(1);
});

test.each(['light', 'dark'] as const)(
  '%s: refocus requires a server-returned selected terminal but does not request a product',
  async color => {
    const a = mount(color);
    try {
      const refocus = () => a.button('price-lookup-barcode-refocus')!;
      expect(refocus()).toBeDefined();
      expect(refocus().props.accessibilityRole).toBe('button');
      expect(refocus().props.accessibilityLabel).toBe('Barkod alanına odaklan');
      expect(refocus().props.accessibilityHint).toContain('ödeme başlatmaz');
      expect(refocus().props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      expect(refocus().props.disabled).toBe(true);
      expect(refocus().props.accessibilityState).toEqual({disabled: true});
      act(() => {refocus().props.onPress();});
      expect(a.eligibleTerminals).not.toHaveBeenCalled();
      expect(a.lookupCatalog).not.toHaveBeenCalled();

      await act(async () => {
        a.button('price-lookup-load-terminals')!.props.onPress();
      });
      expect(a.eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(refocus().props.disabled).toBe(true);
      act(() => {
        a.button('price-lookup-terminal-' + terminalId)!.props.onPress();
      });
      expect(refocus().props.disabled).toBe(false);
      expect(refocus().props.accessibilityState).toEqual({disabled: false});

      // Focus is local only: keyboard-wedge Enter remains a separate action.
      act(() => {refocus().props.onPress();});
      expect(a.eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(a.lookupCatalog).not.toHaveBeenCalled();
      expect(a.renderer.root.findByProps({testID: 'price-lookup-barcode'})
        .props.maxLength).toBe(64);
      expect(JSON.stringify(a.renderer.toJSON()))
        .not.toContain('TEST_ONLY_NEVER_RENDER_TOKEN');
      expect(a.renderer.root.findAllByProps({
        testID: 'price-lookup-amount-unavailable',
      }).length).toBeGreaterThan(0);
    } finally {
      act(() => a.renderer.unmount());
    }
  },
);

test('while a barcode lookup is in flight manual focus and repeated Enter cannot start a second call', async () => {
  const a = mount();
  let settle!: (result: unknown) => void;
  a.lookupCatalog.mockImplementationOnce(() => new Promise(resolve => {
    settle = resolve;
  }));
  try {
    await act(async () => {
      a.button('price-lookup-load-terminals')!.props.onPress();
    });
    act(() => {
      a.button('price-lookup-terminal-' + terminalId)!.props.onPress();
      a.renderer.root.findByProps({testID: 'price-lookup-barcode'})
        .props.onChangeText(barcode);
    });
    act(() => {
      a.renderer.root.findByProps({testID: 'price-lookup-barcode'})
        .props.onSubmitEditing();
    });
    expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    expect(a.button('price-lookup-barcode-refocus')!.props.disabled).toBe(true);
    act(() => {
      a.button('price-lookup-barcode-refocus')!.props.onPress();
      a.renderer.root.findByProps({testID: 'price-lookup-barcode'})
        .props.onSubmitEditing();
    });
    expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    await act(async () => {
      settle({status: 'FOUND', item: {
        barcode, stockCode: 'SKU-01', description: 'Ürün',
      }});
    });
    expect(a.button('price-lookup-barcode-refocus')!.props.disabled).toBe(false);
    expect(a.renderer.root.findAllByProps({
      testID: 'price-lookup-amount-unavailable',
    }).length).toBeGreaterThan(0);
  } finally {
    act(() => a.renderer.unmount());
  }
});

test.each([
  ['signed out', null, selectedStore],
  ['expired', {...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z'}, selectedStore],
  ['foreign store', session, {...selectedStore, storeId: 'foreign-store'}],
] as const)('%s never exposes authorized manual refocus or a lookup request',
  (_name, auth, store) => {
    const a = mount('dark', auth as PosSessionSnapshot | null,
      store as PosStoreSelection);
    try {
      expect(a.button('price-lookup-barcode-refocus')).toBeUndefined();
      expect(a.renderer.root.findAllByProps({
        testID: 'price-lookup-locked',
      }).length).toBeGreaterThan(0);
      expect(a.lookupCatalog).not.toHaveBeenCalled();
      expect(a.eligibleTerminals).not.toHaveBeenCalled();
    } finally {
      act(() => a.renderer.unmount());
    }
  },
);


test.each(['light', 'dark'] as const)(
  '%s: token expiry revokes retained Fiyat Gor native focus and barcode events',
  async color => {
    const beforeExpiry = Date.parse('2031-01-01T00:00:00Z');
    const clock = jest.spyOn(Date, 'now').mockReturnValue(beforeExpiry);
    const focusProbe = jest.spyOn(
      priceLookupModel, 'focusAuthorizedPriceLookupBarcode',
    );
    const expiringSession: PosSessionSnapshot = {
      ...session,
      accessTokenExpiresAt: new Date(beforeExpiry + 1000).toISOString(),
    };
    const a = mount(color, expiringSession);
    try {
      await act(async () => {
        a.button('price-lookup-load-terminals')!.props.onPress();
      });
      act(() => {a.button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      expect(a.button('price-lookup-barcode-refocus')!.props.disabled).toBe(false);

      // Retain native events from an authorized render. Clock expiration alone
      // does not force React to paint, so handlers must revalidate on dispatch.
      const oldFocus = a.button('price-lookup-barcode-refocus')!.props.onPress;
      const oldEdit = a.renderer.root.findByProps({
        testID: 'price-lookup-barcode',
      }).props.onChangeText;
      const oldChoice = a.button('price-lookup-terminal-' + terminalId)!.props.onPress;
      clock.mockReturnValue(beforeExpiry + 1001);
      act(() => {oldFocus(); oldEdit(barcode); oldChoice();});
      expect(focusProbe).toHaveBeenCalledTimes(1);
      expect(focusProbe.mock.calls[0][0]).toBe(false);
      expect(a.renderer.root.findByProps({
        testID: 'price-lookup-barcode',
      }).props.value).toBe('');
      expect(a.lookupCatalog).not.toHaveBeenCalled();
      expect(a.eligibleTerminals).toHaveBeenCalledTimes(1);

      act(() => {a.renderer.update(<PriceLookupPanel {...a.props}/>);});
      expect(a.renderer.root.findAllByProps({testID: 'price-lookup-locked'}).length)
        .toBeGreaterThan(0);
      expect(a.button('price-lookup-barcode-refocus')).toBeUndefined();
      expect(a.lookupCatalog).not.toHaveBeenCalled();
    } finally {
      act(() => a.renderer.unmount());
      focusProbe.mockRestore();
      clock.mockRestore();
    }
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});

test('Fiyat Gör input mode switches software keyboard policy without query, preserves code and rejects old submit',async()=>{
  const a=mount();
  try{
    const input=()=>a.renderer.root.findByProps({testID:'price-lookup-barcode'});
    const mode=()=>a.button('price-lookup-barcode-entry-mode')!;
    expect(mode().props.disabled).toBe(true);expect(input().props.showSoftInputOnFocus).toBe(true);
    await act(async()=>{a.button('price-lookup-load-terminals')!.props.onPress();});
    act(()=>a.button('price-lookup-terminal-'+terminalId)!.props.onPress());
    act(()=>input().props.onChangeText(barcode));
    const oldEnter=input().props.onSubmitEditing,oldEdit=input().props.onChangeText,oldMode=mode().props.onPress;
    act(()=>oldMode());expect(mode().props.accessibilityState.checked).toBe(true);
    expect(input().props.showSoftInputOnFocus).toBe(false);expect(input().props.value).toBe(barcode);
    act(()=>{oldEnter();oldEdit('000');oldMode();});
    expect(a.lookupCatalog).not.toHaveBeenCalled();expect(input().props.value).toBe(barcode);
    await act(async()=>{input().props.onSubmitEditing();});expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    expect(a.renderer.root.findAllByProps({testID:'price-lookup-found'}).length).toBeGreaterThan(0);
    act(()=>mode().props.onPress());expect(input().props.showSoftInputOnFocus).toBe(true);
    expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    expect(a.renderer.root.findAllByProps({testID:'catalog-add-button'})).toHaveLength(0);
    const stale=mode().props.onPress;
    act(()=>a.renderer.update(<PriceLookupPanel {...a.props} session={{...session,accessToken:'NEW_JWT'}}/>));
    act(()=>stale());expect(input().props.showSoftInputOnFocus).toBe(true);expect(mode().props.disabled).toBe(true);
  }finally{act(()=>a.renderer.unmount());}
});

test('retained input mode control cannot switch during an admitted lookup',async()=>{
  const a=mount();
  try{
    await act(async()=>{a.button('price-lookup-load-terminals')!.props.onPress();});
    act(()=>a.button('price-lookup-terminal-'+terminalId)!.props.onPress());
    const input=()=>a.renderer.root.findByProps({testID:'price-lookup-barcode'});
    act(()=>input().props.onChangeText(barcode));
    const oldMode=a.button('price-lookup-barcode-entry-mode')!.props.onPress;
    let resolve!:(value:unknown)=>void;const pending=new Promise(r=>{resolve=r;});a.lookupCatalog.mockReturnValueOnce(pending);
    act(()=>input().props.onSubmitEditing());expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    expect(a.button('price-lookup-barcode-entry-mode')!.props.disabled).toBe(true);
    act(()=>oldMode());expect(input().props.showSoftInputOnFocus).toBe(true);
    await act(async()=>{resolve({status:'FOUND',item:{barcode,stockCode:'A',description:'Ürün'}});await pending;});
    expect(a.lookupCatalog).toHaveBeenCalledTimes(1);
    act(()=>a.button('price-lookup-barcode-entry-mode')!.props.onPress());expect(input().props.showSoftInputOnFocus).toBe(false);
  }finally{act(()=>a.renderer.unmount());}
});
