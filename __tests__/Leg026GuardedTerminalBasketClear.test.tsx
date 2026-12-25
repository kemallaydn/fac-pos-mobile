import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const userId = '5f46dc08-1cf7-4ed3-a2db-e5903103be79';
const merchantId = 'e084b628-dd39-4617-865c-71e7c2dffcf3';
const storeId = 'c1c5a035-24ae-4b4d-9af0-5a73e7a9a450';
const terminalA = 'f1b2d4b6-9e9d-4d0a-89d0-a761361ec4b3';
const terminalB = '30773e7c-fd44-4c74-8a79-4f08b67bed17';
const authorizedSession: PosSessionSnapshot = {
  accessToken: 'IN_MEMORY_TEST_TOKEN_ONLY',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: '01'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Untrusted', storeName: 'Untrusted',
};
const rows = [
  {barcode: '8690000000200', stockCode: 'ITEM-20', description: 'Örnek ürün', quantity: 2},
];

function fixture(color: 'light'|'dark') {
  const eligibleTerminals = jest.fn().mockResolvedValue({
    terminals: [{id: terminalA, code: 'POS-A'}, {id: terminalB, code: 'POS-B'}],
  });
  const lookupCatalog = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals, lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onClear = jest.fn();
  const props = {
    palette: getPosPalette(color),
    baseUrl: 'https://pos.example.test',
    session: authorizedSession,
    selectedStore,
    lines: rows as readonly typeof rows[number][],
    onAdd: jest.fn(),
    onBatchAdd: jest.fn(),
    onQuantity: jest.fn(),
    onClear,
    onReplace: jest.fn(),
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<CatalogPanel {...props} />);
  });
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function');
  const press = (id: string) => {
    expect(button(id)).toBeDefined();
    act(() => button(id)!.props.onPress());
  };
  const updateLines = (lines: typeof rows) => {
    act(() => {
      renderer.update(<CatalogPanel {...props} lines={lines} />);
    });
  };
  return {renderer, props, button, press, updateLines,
    onClear, eligibleTerminals, lookupCatalog};
}

test.each(['light', 'dark'] as const)(
  '%s: terminal refresh cannot silently delete unpriced barcode identity lines',
  async color => {
    const f = fixture(color);
    try {
      const load = f.button('catalog-terminal-load')!;
      expect(load.props.accessibilityRole).toBe('button');
      expect(load.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      f.press('catalog-terminal-load');
      expect(f.onClear).not.toHaveBeenCalled();
      expect(f.eligibleTerminals).not.toHaveBeenCalled();
      expect(f.lookupCatalog).not.toHaveBeenCalled();
      expect(JSON.stringify(f.renderer.toJSON())).toContain('Ürün listesi dolu');

      // The existing explicit clear already has two-step confirmation.
      f.press('basket-clear');
      expect(f.button('basket-clear-cancel')).toBeDefined();
      expect(f.onClear).not.toHaveBeenCalled();
      f.press('basket-clear-cancel');
      expect(f.onClear).not.toHaveBeenCalled();
      f.press('basket-clear');
      expect(f.onClear).not.toHaveBeenCalled();
      f.press('basket-clear');
      expect(f.onClear).toHaveBeenCalledTimes(1);

      // Simulate the outer identity-only basket reducer applying the clear.
      f.updateLines([]);
      f.onClear.mockClear();
      await act(async () => {
        f.button('catalog-terminal-load')!.props.onPress();
      });
      expect(f.eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(f.onClear).toHaveBeenCalledTimes(1);
      f.press('catalog-terminal-choice-' + terminalA);
      expect(f.onClear).toHaveBeenCalledTimes(2);

      // New scanned identity lines belong to the first terminal.
      // Switching to a second terminal must not silently adopt/discard them.
      f.updateLines(rows);
      f.press('catalog-terminal-choice-' + terminalB);
      expect(f.onClear).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(f.renderer.toJSON()))
        .toContain('Terminal değiştirmeden önce');
      f.press('basket-clear');
      expect(f.onClear).toHaveBeenCalledTimes(2);
      f.press('basket-clear');
      expect(f.onClear).toHaveBeenCalledTimes(3);
      f.updateLines([]);
      f.press('catalog-terminal-choice-' + terminalB);
      expect(f.onClear).toHaveBeenCalledTimes(4);
      expect(f.lookupCatalog).not.toHaveBeenCalled();
      expect(JSON.stringify(f.renderer.toJSON()))
        .not.toContain('IN_MEMORY_TEST_TOKEN_ONLY');
    } finally {
      act(() => f.renderer.unmount());
    }
  },
);

test('foreign or expired session cannot trigger terminal reload or see the current local basket', () => {
  const f = fixture('dark');
  try {
    for (const candidate of [
      {...authorizedSession, accessTokenExpiresAt: '2000-01-01T00:00:00Z'},
      {...authorizedSession, context: {...authorizedSession.context, userId: 'foreign'}},
    ]) {
      act(() => {
        f.renderer.update(
          <CatalogPanel {...f.props} session={candidate} />,
        );
      });
      expect(f.button('catalog-terminal-load')).toBeUndefined();
      expect(f.button('basket-clear')).toBeUndefined();
      expect(f.renderer.root.findAllByProps({testID:'catalog-locked'}).length)
        .toBeGreaterThan(0);
    }
    expect(f.onClear).not.toHaveBeenCalled();
    expect(f.eligibleTerminals).not.toHaveBeenCalled();
  } finally {
    act(() => f.renderer.unmount());
  }
});


test.each(['light', 'dark'] as const)(
  '%s: old basket clear/search/sort actions cannot affect a new session or origin',
  color => {
    const f = fixture(color);
    try {
      // Capture the old native callbacks, including an already-confirmable
      // clear action, then replace the operator before any old event fires.
      f.press('basket-clear');
      const staleClear = f.button('basket-clear')!.props.onPress;
      const staleSearch = f.renderer.root.findByProps({
        testID: 'basket-search-input',
      }).props.onChangeText;
      const staleSort = f.button('basket-sort-name')!.props.onPress;
      act(() => {
        f.renderer.update(<CatalogPanel {...f.props}
          session={{...authorizedSession, accessToken: 'NEW_SESSION_TOKEN'}}
          baseUrl="https://next-pos.example.test"/>,
        );
      });
      f.onClear.mockClear();
      act(() => {
        staleClear();
        staleSearch('ITEM-20');
        staleSort();
      });
      expect(f.onClear).not.toHaveBeenCalled();
      expect(f.renderer.root.findAllByProps({
        testID: 'basket-clear-warning',
      })).toHaveLength(0);
      expect(f.renderer.root.findByProps({
        testID: 'basket-search-input',
      }).props.value).toBe('');
      expect(f.button('basket-sort-name')!.props.accessibilityState.checked)
        .toBe(false);

      // Only the new active render may begin and confirm a fresh clear intent.
      f.press('basket-clear');
      expect(f.onClear).not.toHaveBeenCalled();
      expect(f.renderer.root.findAllByProps({
        testID: 'basket-clear-warning',
      }).length).toBeGreaterThan(0);
      f.press('basket-clear');
      expect(f.onClear).toHaveBeenCalledTimes(1);
    } finally {
      act(() => f.renderer.unmount());
    }
  },
);


test.each(['light', 'dark'] as const)(
  '%s: old basket cancellation cannot interfere with the next operator',
  color => {
    const f = fixture(color);
    try {
      f.press('basket-clear');
      const oldCancel = f.button('basket-clear-cancel')!.props.onPress;
      act(() => {
        f.renderer.update(<CatalogPanel {...f.props}
          session={{...authorizedSession, accessToken: 'REPLACEMENT_JWT'}}
          baseUrl="https://next-pos.example.test" />);
      });
      act(() => {oldCancel();});
      expect(f.onClear).not.toHaveBeenCalled();
      expect(f.button('basket-clear-cancel')).toBeUndefined();
      // A newly created confirmation still belongs to the new operator.
      const currentClear = () => {
        const button = f.button('basket-clear');
        expect(button).toBeDefined();
        act(() => button!.props.onPress());
      };
      currentClear();
      expect(f.button('basket-clear-cancel')).toBeDefined();
      act(() => f.button('basket-clear-cancel')!.props.onPress());
      expect(f.button('basket-clear-cancel')).toBeUndefined();
      expect(f.onClear).not.toHaveBeenCalled();
      currentClear();
      currentClear();
      expect(f.onClear).toHaveBeenCalledTimes(1);
    } finally {act(() => f.renderer.unmount());}
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
