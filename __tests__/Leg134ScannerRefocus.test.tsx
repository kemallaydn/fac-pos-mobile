import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import {canRequestCatalogBarcodeFocus} from '../src/features/catalog/catalogScannerFocusModel';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId = 'd7aff2d5-a013-4b1d-b5e9-802e49d4a5a2';
const storeId = '2a8455d3-bfd4-4fee-aa3b-e5af8fc45d85';
const terminalId = '4def71bd-73c1-4c95-a32c-1a2b3d389918';
const userId = 'e75c8d23-702a-4b2d-a4a7-758b0662b087';
const session: PosSessionSnapshot = {
  accessToken: 'test-token-not-for-ui',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Cashier'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, code: '01', name: 'Store'}],
  }]},
};
const selected: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Forged name', storeName: 'Forged store',
};

test('manual focus permission is independent from scan mode but rejects every unsafe scope', () => {
  const valid = {
    validScope: true, storeVerified: true, terminalId,
    eligibleTerminals: [{id: terminalId}], busy: false, loadingTerminals: false,
  };
  expect(canRequestCatalogBarcodeFocus(valid)).toBe(true);
  expect(canRequestCatalogBarcodeFocus({...valid, validScope: false})).toBe(false);
  expect(canRequestCatalogBarcodeFocus({...valid, storeVerified: false})).toBe(false);
  expect(canRequestCatalogBarcodeFocus({...valid, terminalId: ''})).toBe(false);
  expect(canRequestCatalogBarcodeFocus({
    ...valid, terminalId: 'foreign-terminal',
  })).toBe(false);
  expect(canRequestCatalogBarcodeFocus({...valid, eligibleTerminals: []}))
    .toBe(false);
  expect(canRequestCatalogBarcodeFocus({...valid, busy: true})).toBe(false);
  expect(canRequestCatalogBarcodeFocus({...valid, loadingTerminals: true}))
    .toBe(false);
});

function render(
  userSession: PosSessionSnapshot | null,
  store: PosStoreSelection | null,
  color: 'light' | 'dark',
) {
  const effects = {
    onAdd: jest.fn(), onBatchAdd: jest.fn(), onQuantity: jest.fn(),
    onClear: jest.fn(), onReplace: jest.fn(),
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const props = {
    palette: getPosPalette(color),
    baseUrl: 'https://pos.example.test',
    session: userSession,
    selectedStore: store,
    lines: [] as const,
    ...effects,
  };
  act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props} />);});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function');
  return {renderer, button, effects, props};
}

test.each(['light', 'dark'] as const)(
  '%s: focus recovery is gated until an eligible server-returned terminal is selected',
  async scheme => {
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    const lookupCatalog = jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);

    const {renderer, button, effects, props} = render(session, selected, scheme);
    try {
      const refocus = () => button('catalog-barcode-refocus')!;
      expect(refocus().props.disabled).toBe(true);
      expect(refocus().props.accessibilityState).toEqual({disabled: true});
      expect(refocus().props.accessibilityRole).toBe('button');
      expect(refocus().props.accessibilityHint).toContain('ödeme başlatmaz');
      expect(refocus().props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      act(() => {refocus().props.onPress();});

      await act(async () => {button('catalog-terminal-load')!.props.onPress();});
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(refocus().props.disabled).toBe(true);
      act(() => {button('catalog-terminal-choice-' + terminalId)!.props.onPress();});
      expect(refocus().props.disabled).toBe(false);
      expect(refocus().props.accessibilityState).toEqual({disabled: false});

      act(() => {refocus().props.onPress();});
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(effects.onAdd).not.toHaveBeenCalled();
      expect(effects.onReplace).not.toHaveBeenCalled();
      expect(JSON.stringify(renderer.toJSON())).not.toContain('test-token-not-for-ui');

      // The terminal might remain in memory for one render during logout:
      // scope must fail closed before a new focus request.
      act(() => {
        renderer.update(
          <CatalogPanel {...props} session={null} selectedStore={null} />,
        );
      });
      expect(renderer.root.findAllByProps({testID: 'catalog-barcode-refocus'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'catalog-locked'}).length)
        .toBeGreaterThan(0);
      expect(lookupCatalog).not.toHaveBeenCalled();
    } finally {
      act(() => renderer.unmount());
    }
  },
);

test('foreign store and expired session never display the barcode focus action', () => {
  jest.mocked(createPosApiClient).mockClear();
  for (const [userSession, store] of [
    [session, {...selected, storeId: 'foreign-store'}],
    [{...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z'}, selected],
    [null, selected],
  ] as const) {
    const {renderer} = render(userSession as PosSessionSnapshot | null, store, 'dark');
    expect(renderer.root.findAllByProps({testID: 'catalog-barcode-refocus'}))
      .toHaveLength(0);
    expect(renderer.root.findAllByProps({testID: 'catalog-locked'}).length)
      .toBeGreaterThan(0);
    act(() => renderer.unmount());
  }
  expect(createPosApiClient).not.toHaveBeenCalled();
});


test.each(['light', 'dark'] as const)(
  '%s: logout and scope restoration discard previous barcode and basket filter',
  async scheme => {
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    const lookupCatalog = jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const {renderer, button, props} = render(session, selected, scheme);
    try {
      await act(async () => {button('catalog-terminal-load')!.props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId)!.props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onChangeText('8690000000012');
        renderer.root.findByProps({testID: 'basket-search-input'})
          .props.onChangeText('OLD-USER-FILTER');
        button('basket-sort-quantity')!.props.onPress();
      });
      expect(renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.value)
        .toBe('8690000000012');
      expect(renderer.root.findByProps({testID: 'basket-search-input'}).props.value)
        .toBe('OLD-USER-FILTER');
      act(() => {renderer.update(<CatalogPanel {...props} session={null} selectedStore={null} />);});
      expect(renderer.root.findAllByProps({testID: 'catalog-barcode-input'}))
        .toHaveLength(0);
      act(() => {renderer.update(<CatalogPanel {...props} />);});
      expect(renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.value)
        .toBe('');
      expect(renderer.root.findByProps({testID: 'basket-search-input'}).props.value)
        .toBe('');
      expect(button('basket-sort-entered')!.props.accessibilityState)
        .toEqual({checked: true});
      expect(button('catalog-search-button')!.props.disabled).toBe(true);
      expect(button('catalog-barcode-refocus')!.props.disabled).toBe(true);
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(JSON.stringify(renderer.toJSON())).not.toContain('OLD-USER-FILTER');
    } finally {
      act(() => renderer.unmount());
    }
  },
);


test.each(['light', 'dark'] as const)(
  '%s: quick-scan choice fails closed after session/store transition',
  async scheme => {
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    const lookupCatalog = jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const {renderer, button, props} = render(session, selected, scheme);
    try {
      await act(async () => {button('catalog-terminal-load')!.props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId)!.props.onPress();});
      const toggle = () => button('catalog-quick-scan-toggle')!;
      expect(toggle().props.accessibilityState).toEqual({checked: false});
      act(() => {toggle().props.onPress();});
      expect(toggle().props.accessibilityState).toEqual({checked: true});
      act(() => {renderer.update(
        <CatalogPanel {...props} session={null} selectedStore={null} />,
      );});
      expect(button('catalog-quick-scan-toggle')).toBeUndefined();
      act(() => {renderer.update(<CatalogPanel {...props} />);});
      expect(toggle().props.accessibilityState).toEqual({checked: false});
      expect(toggle().props.accessibilityRole).toBe('switch');
      expect(button('catalog-barcode-refocus')!.props.disabled).toBe(true);
      expect(renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.value)
        .toBe('');
      expect(lookupCatalog).not.toHaveBeenCalled();
      await act(async () => {button('catalog-terminal-load')!.props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId)!.props.onPress();});
      expect(toggle().props.accessibilityState).toEqual({checked: false});
      act(() => {toggle().props.onPress();});
      expect(toggle().props.accessibilityState).toEqual({checked: true});
      expect(lookupCatalog).not.toHaveBeenCalled();
    } finally {
      act(() => renderer.unmount());
    }
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
