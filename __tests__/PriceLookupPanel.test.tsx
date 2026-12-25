import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PriceLookupPanel from '../src/features/price-lookup/PriceLookupPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const userId = 'b4f91c06-8f99-4e2f-ac05-80e6fb7846be';
const merchantId = 'deedba45-9d71-4886-b09b-173d0a2d0820';
const storeId = '1063223e-911a-4ba1-a1ef-3a127498ff3f';
const terminalId = '7671c23b-927c-48ea-a49c-8c0d1d9a02d2';
const barcode = '0869000000001';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_TOKEN_NEVER_DISPLAY',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Onaylı Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'STORE1'}],
  }]},
};
const selection: PosStoreSelection = {
  merchantId, storeId, merchantName: 'SAHTE MARKET',
  storeName: 'SAHTE MAGAZA',
};
const palette = getPosPalette('light');
const eligibleTerminals = jest.fn();
const lookupCatalog = jest.fn();

function mount(
  auth: PosSessionSnapshot | null = session,
  store: PosStoreSelection | null = selection,
  scheme: 'light' | 'dark' = 'light',
) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <PriceLookupPanel palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={auth} selectedStore={store}/>,
    );
  });
  const button = (testID: string) => renderer.root.findAllByProps({testID})
    .find(node => typeof node.props.onPress === 'function');
  return {renderer, button};
}

beforeEach(() => {
  jest.clearAllMocks();
  eligibleTerminals.mockResolvedValue({
    terminals: [{id: terminalId, code: 'POS-01'}],
  });
  lookupCatalog.mockResolvedValue({
    status: 'FOUND',
    item: {barcode, stockCode: 'SKU-01', description: 'Deneme Ürün'},
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals,
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
});

test.each([
  ['signed out', null, selection],
  ['expired', {...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z'}, selection],
  ['foreign store', session, {...selection, storeId: 'foreign'}],
  ['no store', session, null],
] as const)('%s never renders product identities or calls provider',
  (_reason, auth, store) => {
    const {renderer, button} = mount(
      auth as PosSessionSnapshot | null, store as PosStoreSelection | null,
    );
    expect(renderer.root.findByProps({testID: 'price-lookup-locked'})).toBeDefined();
    expect(renderer.root.findByProps({testID: 'price-lookup-amount-unavailable'}))
      .toBeDefined();
    expect(renderer.root.findAllByProps({testID: 'price-lookup-store'})).toHaveLength(0);
    expect(renderer.root.findAllByProps({testID: 'price-lookup-found'})).toHaveLength(0);
    expect(button('price-lookup-load-terminals')).toBeUndefined();
    expect(createPosApiClient).not.toHaveBeenCalled();
    act(() => renderer.unmount());
  },
);

test('authorized store and eligible terminal allow identity-only manual/Enter lookup', async () => {
  const {renderer, button} = mount();
  expect(renderer.root.findByProps({testID: 'price-lookup-store'}).props.children)
    .toBe('Onaylı Market / Merkez');
  expect(button('price-lookup-search')?.props.disabled).toBe(true);
  await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
  expect(eligibleTerminals).toHaveBeenCalledWith({
    merchantId, storeId, accessToken: 'TEST_TOKEN_NEVER_DISPLAY',
  });
  act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
  const input = renderer.root.findByProps({testID: 'price-lookup-barcode'});
  expect(input.props.submitBehavior).toBe('submit');
  expect(input.props.returnKeyType).toBe('done');
  act(() => {input.props.onChangeText(barcode);});
  expect(button('price-lookup-search')?.props.disabled).toBe(false);
  await act(async () => {
    renderer.root.findByProps({testID: 'price-lookup-barcode'}).props.onSubmitEditing();
    renderer.root.findByProps({testID: 'price-lookup-barcode'}).props.onSubmitEditing();
  });
  expect(lookupCatalog).toHaveBeenCalledTimes(1);
  expect(lookupCatalog).toHaveBeenCalledWith({
    merchantId, storeId, terminalId, barcode,
    accessToken: 'TEST_TOKEN_NEVER_DISPLAY',
  });
  expect(renderer.root.findByProps({testID: 'price-lookup-found'})).toBeDefined();
  expect(renderer.root.findByProps({testID: 'price-lookup-amount-unavailable'}))
    .toBeDefined();
  expect(renderer.root.findByProps({testID: 'price-lookup-notice'}).props.children)
    .toMatch(/Fiyat, KDV ve stok henüz doğrulanmadı/);
  act(() => renderer.unmount());
});

test('not-found or mismatched barcode never shows stale product or any price', async () => {
  lookupCatalog.mockResolvedValueOnce({
    status: 'FOUND', item: {barcode: '123456', stockCode: 'WRONG', description: 'Yanlış'},
  }).mockResolvedValueOnce({status: 'NOT_FOUND', item: null});
  const {renderer, button} = mount();
  await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
  act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
  act(() => {
    renderer.root.findByProps({testID: 'price-lookup-barcode'})
      .props.onChangeText(barcode);
  });
  await act(async () => {button('price-lookup-search')!.props.onPress();});
  expect(renderer.root.findAllByProps({testID: 'price-lookup-found'})).toHaveLength(0);
  expect(renderer.root.findByProps({testID: 'price-lookup-notice'}).props.children)
    .toMatch(/farklı veya eksik/);
  await act(async () => {button('price-lookup-search')!.props.onPress();});
  expect(renderer.root.findAllByProps({testID: 'price-lookup-found'})).toHaveLength(0);
  expect(renderer.root.findByProps({testID: 'price-lookup-notice'}).props.children)
    .toMatch(/bulunamadı/);
  act(() => renderer.unmount());
});

test('an in-flight response after logout cannot reveal a former-store product', async () => {
  let settle!: (result: {
    status: 'FOUND'; item: {barcode: string; stockCode: string; description: string};
  }) => void;
  lookupCatalog.mockImplementation(() => new Promise(resolve => {settle = resolve;}));
  const {renderer, button} = mount();
  await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
  act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
  act(() => {
    renderer.root.findByProps({testID: 'price-lookup-barcode'})
      .props.onChangeText(barcode);
  });
  act(() => {button('price-lookup-search')!.props.onPress();});
  act(() => {
    renderer.update(<PriceLookupPanel palette={palette}
      baseUrl="https://pos.example.test" session={null} selectedStore={null}/>);
  });
  await act(async () => {
    settle({status: 'FOUND', item: {
      barcode, stockCode: 'STALE', description: 'Eski Ürün',
    }});
  });
  expect(renderer.root.findByProps({testID: 'price-lookup-locked'})).toBeDefined();
  expect(renderer.root.findAllByProps({testID: 'price-lookup-found'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'price-lookup-notice'})).toHaveLength(0);
  act(() => renderer.unmount());
});

test('editing invalidates a delayed lookup even for the same valid store', async () => {
  let settle!: (result: {
    status: 'FOUND'; item: {barcode: string; stockCode: string; description: string};
  }) => void;
  lookupCatalog.mockImplementation(() => new Promise(resolve => {settle = resolve;}));
  const {renderer, button} = mount();
  await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
  act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
  act(() => {
    renderer.root.findByProps({testID: 'price-lookup-barcode'})
      .props.onChangeText(barcode);
  });
  act(() => {button('price-lookup-search')!.props.onPress();});
  act(() => {
    renderer.root.findByProps({testID: 'price-lookup-barcode'})
      .props.onChangeText('0869000000002');
  });
  await act(async () => {
    settle({status: 'FOUND', item: {barcode, stockCode: 'STALE', description: 'Eski'}});
  });
  expect(renderer.root.findAllByProps({testID: 'price-lookup-found'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'price-lookup-notice'})).toHaveLength(0);
  act(() => renderer.unmount());
});


test('rapid double tap loads eligible terminals exactly once', async () => {
  let resolve!: (value: {terminals: {id: string; code: string}[]}) => void;
  eligibleTerminals.mockImplementation(() =>
    new Promise(done => {resolve = done;}));
  const {renderer, button} = mount();
  act(() => {
    button('price-lookup-load-terminals')!.props.onPress();
    button('price-lookup-load-terminals')!.props.onPress();
  });
  expect(eligibleTerminals).toHaveBeenCalledTimes(1);
  await act(async () => {resolve({terminals: [{id: terminalId, code: 'POS-01'}]});});
  expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'}).length)
    .toBeGreaterThan(0);
  act(() => renderer.unmount());
});

test('slow eligible terminal result cannot populate Fiyat Gor after sign out', async () => {
  let resolve!: (value: {terminals: {id: string; code: string}[]}) => void;
  eligibleTerminals.mockImplementation(() =>
    new Promise(done => {resolve = done;}));
  const {renderer, button} = mount();
  act(() => {
    button('price-lookup-load-terminals')!.props.onPress();
    renderer.update(
      <PriceLookupPanel palette={palette} baseUrl="https://pos.example.test"
        session={null} selectedStore={null}/>,
    );
  });
  await act(async () => {resolve({terminals: [{id: terminalId, code: 'POS-01'}]});});
  expect(renderer.root.findAllByProps({testID: 'price-lookup-locked'}).length)
    .toBeGreaterThan(0);
  expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'})).toHaveLength(0);
  act(() => renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: FOUND identity is one accessible, explicitly price-unverified summary',
  async scheme => {
    const {renderer, button} = mount(session, selection, scheme);
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'price-lookup-barcode'})
          .props.onChangeText(barcode);
      });
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      const found = renderer.root.findByProps({testID: 'price-lookup-found'});
      expect(found.props.accessible).toBe(true);
      expect(found.props.accessibilityRole).toBe('text');
      expect(found.props.accessibilityLabel).toBe(
        'Deneme Ürün, stok kodu SKU-01, barkod ' + barcode +
        '. Fiyat ve stok doğrulanmadı.');
      expect(renderer.root.findByProps({testID: 'price-lookup-amount-unavailable'}))
        .toBeDefined();
      expect(JSON.stringify(renderer.toJSON())).not.toContain('TEST_TOKEN_NEVER_DISPLAY');
      expect(JSON.stringify(renderer.toJSON())).not.toContain('Ödeme onaylandı');
      // A scope revoke removes the entire product summary, not just visible text.
      act(() => {renderer.update(<PriceLookupPanel
        palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={null} selectedStore={null}/>);});
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({
        accessibilityLabel: 'Deneme Ürün, stok kodu SKU-01, barkod ' + barcode +
          '. Fiyat ve stok doğrulanmadı.',
      })).toHaveLength(0);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: Fiyat Gör survives same-ID selection rerender, revokes on actual store switch',
  async scheme => {
    const otherId = '605d70a8-8baf-4e74-a40a-bb12e2c8ad6e';
    const twoStores: PosSessionSnapshot = {
      ...session, context: {userId, merchants: [{
        id: merchantId, name: 'Onaylı Market', role: 'CASHIER',
        stores: [
          {id: storeId, name: 'Merkez', code: 'STORE1'},
          {id: otherId, name: 'Şube', code: 'STORE2'},
        ],
      }]},
    };
    const {renderer, button} = mount(twoStores, selection, scheme);
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'price-lookup-barcode'})
          .props.onChangeText(barcode);
      });
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
        .not.toHaveLength(0);
      expect(lookupCatalog).toHaveBeenCalledTimes(1);

      act(() => {renderer.update(<PriceLookupPanel
        palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={twoStores} selectedStore={{...selection,
          merchantName: 'LOCAL LABEL', storeName: 'LOCAL LABEL'}}/>);});
      expect(renderer.root.findByProps({testID: 'price-lookup-store'}).props.children)
        .toBe('Onaylı Market / Merkez');
      expect(renderer.root.findByProps({testID: 'price-lookup-barcode'}).props.value)
        .toBe(barcode);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}).length)
        .toBeGreaterThan(0);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'}).length)
        .toBeGreaterThan(0);
      expect(button('price-lookup-search')!.props.disabled).toBe(false);
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(renderer.toJSON())).not.toContain('TEST_TOKEN_NEVER_DISPLAY');

      // Different real store is a security boundary, even for same session.
      act(() => {renderer.update(<PriceLookupPanel
        palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={twoStores} selectedStore={{...selection, storeId: otherId}}/>);});
      expect(renderer.root.findByProps({testID: 'price-lookup-store'}).props.children)
        .toBe('Onaylı Market / Şube');
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
        .toHaveLength(0);
      expect(renderer.root.findByProps({testID: 'price-lookup-barcode'}).props.value)
        .toBe('');
      expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'}))
        .toHaveLength(0);
      expect(button('price-lookup-search')!.props.disabled).toBe(true);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-amount-unavailable'}).length)
        .toBeGreaterThan(0);
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: read-only Fiyat Gör TIMEOUT permits explicit GET retry without payment',
  async scheme => {
    lookupCatalog.mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
      .mockResolvedValueOnce({status: 'FOUND', item: {
        barcode, stockCode: 'SKU-01', description: 'Deneme Ürün',
      }});
    const {renderer, button} = mount(session, selection, scheme);
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'price-lookup-barcode'})
          .props.onChangeText(barcode);
      });
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-network-notice'}).length)
        .toBeGreaterThan(0);
      const retry = button('price-lookup-network-retry')!;
      expect(retry.props.disabled).toBe(false);
      await act(async () => {retry.props.onPress(); retry.props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-network-recovery'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}).length)
        .toBeGreaterThan(0);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-amount-unavailable'}).length)
        .toBeGreaterThan(0);
      expect(JSON.stringify(renderer.toJSON())).not.toContain('Ödeme onaylandı');
      expect(JSON.stringify(renderer.toJSON())).not.toContain('TEST_TOKEN_NEVER_DISPLAY');
      act(() => {renderer.update(<PriceLookupPanel
        palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={null} selectedStore={null}/>);});
      expect(renderer.root.findAllByProps({testID: 'price-lookup-network-recovery'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
        .toHaveLength(0);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: Fiyat Gör ignores prior origin terminal choices and load after A-B-A',
  async scheme => {
    const {renderer, button} = mount(session, selection, scheme);
    const render = (baseUrl: string) =>
      <PriceLookupPanel palette={getPosPalette(scheme)}
        baseUrl={baseUrl} session={session} selectedStore={selection}/>;
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      const staleChoice = button('price-lookup-terminal-' + terminalId)!.props.onPress;
      const staleLoad = button('price-lookup-load-terminals')!.props.onPress;
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      act(() => {renderer.update(render('https://b-pos.test'));});
      act(() => {renderer.update(render('https://pos.example.test'));});
      expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'}))
        .toHaveLength(0);
      await act(async () => {staleChoice(); staleLoad();});
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(button('price-lookup-search')?.props.disabled).toBe(true);
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      expect(eligibleTerminals).toHaveBeenCalledTimes(2);
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'price-lookup-barcode'})
          .props.onChangeText(barcode);
      });
      expect(button('price-lookup-search')?.props.disabled).toBe(false);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: Fiyat Gör rejects old terminal radio callback during and after refreshed list',
  async scheme => {
    let finish!: (value: {terminals: {id: string; code: string}[]}) => void;
    eligibleTerminals
      .mockResolvedValueOnce({terminals: [{id: terminalId, code: 'POS-01'}]})
      .mockImplementationOnce(() => new Promise(resolve => {finish = resolve;}));
    const {renderer, button} = mount(session, selection, scheme);
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      const staleChoice = button('price-lookup-terminal-' + terminalId)!.props.onPress;
      act(() => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {staleChoice();});
      expect(button('price-lookup-search')?.props.disabled).toBe(true);
      await act(async () => {finish({terminals: [{id: terminalId, code: 'POS-01'}]});});
      act(() => {staleChoice();});
      expect(button('price-lookup-search')?.props.disabled).toBe(true);
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'price-lookup-barcode'})
          .props.onChangeText(barcode);
      });
      expect(button('price-lookup-search')?.props.disabled).toBe(false);
      expect(eligibleTerminals).toHaveBeenCalledTimes(2);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: Fiyat Gor stale T1 native Enter/search/radio fail after T1-T2-T1',
  async scheme => {
    const t2 = '45ea1613-1eb4-4c97-88ab-f52b80699e4f';
    eligibleTerminals.mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}, {id: t2, code: 'POS-02'}],
    });
    lookupCatalog.mockResolvedValue({status: 'NOT_FOUND'});
    const {renderer, button} = mount(session, selection, scheme);
    const input = () => renderer.root.findByProps({testID: 'price-lookup-barcode'});
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      const preChoiceEdit = input().props.onChangeText;
      act(() => {
        button('price-lookup-terminal-' + terminalId)!.props.onPress();
        preChoiceEdit(barcode);
      });
      expect(input().props.value).toBe(barcode);
      act(() => {preChoiceEdit('9999999999999');});
      expect(input().props.value).toBe(barcode);
      const staleEnter = input().props.onSubmitEditing;
      const staleSearch = button('price-lookup-search')!.props.onPress;
      const staleEdit = input().props.onChangeText;
      const stalePickT2 = button('price-lookup-terminal-' + t2)!.props.onPress;

      act(() => {button('price-lookup-terminal-' + t2)!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {input().props.onChangeText(barcode);});
      await act(async () => {
        staleEnter();
        staleSearch();
        staleEdit('9999999999999');
        stalePickT2();
      });
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(input().props.value).toBe(barcode);
      expect(button('price-lookup-search')?.props.disabled).toBe(false);

      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenLastCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
        terminalId, barcode,
      });
      act(() => {button('price-lookup-terminal-' + t2)!.props.onPress();});
      act(() => {input().props.onChangeText(barcode);});
      await act(async () => {input().props.onSubmitEditing();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      expect(lookupCatalog).toHaveBeenLastCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
        terminalId: t2, barcode,
      });
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);


test.each([["light","UNAUTHORIZED","Oturum geçersiz"],["light","FORBIDDEN","terminal yetkisi doğrulanamadı"],["light","TIMEOUT","Sunucuya ulaşılamadı"],["light","NETWORK_UNAVAILABLE","Sunucuya ulaşılamadı"],["light","CONFIGURATION","HTTPS adresi"],["light","INVALID_RESPONSE","terminal listesi doğrulanamadı"],["light","HTTP_ERROR","terminal listesi yüklenemedi"],["dark","UNAUTHORIZED","Oturum geçersiz"],["dark","FORBIDDEN","terminal yetkisi doğrulanamadı"],["dark","TIMEOUT","Sunucuya ulaşılamadı"],["dark","NETWORK_UNAVAILABLE","Sunucuya ulaşılamadı"],["dark","CONFIGURATION","HTTPS adresi"],["dark","INVALID_RESPONSE","terminal listesi doğrulanamadı"],["dark","HTTP_ERROR","terminal listesi yüklenemedi"]] as const)(
  '%s: Fiyat Gor terminal list %s fails closed and explicit retry recovers',
  async (scheme, failure, notice) => {
    eligibleTerminals
      .mockRejectedValueOnce(new PosApiFailure(failure))
      .mockResolvedValue({terminals: [{id: terminalId, code: 'POS-01'}]});
    const {renderer, button} = mount(session, selection, scheme);
    try {
      await act(async () => {
        button('price-lookup-load-terminals')!.props.onPress();
      });
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(eligibleTerminals).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
      });
      expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'}))
        .toHaveLength(0);
      expect(button('price-lookup-search')?.props.disabled).toBe(true);
      expect(renderer.root.findByProps({testID: 'price-lookup-barcode'})
        .props.editable).toBe(false);
      expect(renderer.root.findByProps({testID: 'price-lookup-notice'})
        .props.children).toContain(notice);
      expect(lookupCatalog).not.toHaveBeenCalled();

      await act(async () => {
        button('price-lookup-load-terminals')!.props.onPress();
      });
      expect(eligibleTerminals).toHaveBeenCalledTimes(2);
      act(() => {
        button('price-lookup-terminal-' + terminalId)!.props.onPress();
      });
      act(() => {
        renderer.root.findByProps({testID: 'price-lookup-barcode'})
          .props.onChangeText(barcode);
      });
      expect(button('price-lookup-search')?.props.disabled).toBe(false);
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId, terminalId, barcode,
      });
      expect(renderer.root.findByProps({testID: 'price-lookup-found'}))
        .toBeDefined();
      expect(renderer.root.findByProps({testID: 'price-lookup-amount-unavailable'}))
        .toBeDefined();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: in-place token rotation revokes delayed Fiyat Gor identity and native handlers',
  async scheme => {
    const auth = {...session}; // Same object, but the bearer changes before I/O settles.
    let settle!: (data: {
      status: 'FOUND'; item: {barcode: string; stockCode: string; description: string};
    }) => void;
    lookupCatalog.mockImplementation(() => new Promise(
      resolve => {settle = resolve;},
    ));
    const {renderer, button} = mount(auth, selection, scheme);
    const input = () => renderer.root.findByProps({testID: 'price-lookup-barcode'});
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {input().props.onChangeText(barcode);});
      const oldEnter = input().props.onSubmitEditing;
      const oldSearch = button('price-lookup-search')!.props.onPress;
      const oldEdit = input().props.onChangeText;
      const oldChoice = button('price-lookup-terminal-' + terminalId)!.props.onPress;
      act(() => {oldSearch();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId, terminalId, barcode,
      });

      // Token rotated in place WITHOUT a React rerender or a new session ref.
      auth.accessToken = 'ROTATED_FIYAT_GOR_TEST_TOKEN';
      await act(async () => {settle({status: 'FOUND', item: {
        barcode, stockCode: 'OLD_TOKEN', description: 'Former auth',
      }});});
      expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'price-lookup-notice'}))
        .toHaveLength(0);
      await act(async () => {
        oldEnter();
        oldSearch();
        oldEdit('0869000000002');
        oldChoice();
      });
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(input().props.value).toBe(barcode);

      // Next render must revoke old terminal candidate list and input.
      act(() => {renderer.update(<PriceLookupPanel
        palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
        session={auth} selectedStore={selection}/>);});
      expect(renderer.root.findAllByProps({testID: 'price-lookup-terminals'}))
        .toHaveLength(0);
      expect(input().props.value).toBe('');
      expect(button('price-lookup-search')?.props.disabled).toBe(true);
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: Fiyat Gor same-terminal barcode A-B-A revokes old Enter/search intent',
  async scheme => {
    const codeB = '0869000000002';
    lookupCatalog.mockResolvedValue({
      status: 'FOUND',
      item: {barcode, stockCode: 'SKU-01', description: 'Deneme Ürün'},
    });
    const {renderer, button} = mount(session, selection, scheme);
    const input = () => renderer.root.findByProps({testID: 'price-lookup-barcode'});
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {input().props.onChangeText(barcode);});
      const oldEnter = input().props.onSubmitEditing;
      const oldSearch = button('price-lookup-search')!.props.onPress;
      const oldEdit = input().props.onChangeText;
      act(() => {input().props.onChangeText(codeB);});
      act(() => {input().props.onChangeText(barcode);});
      await act(async () => {
        oldEnter();
        oldSearch();
        oldEdit(codeB);
      });
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(input().props.value).toBe(barcode);
      act(() => {
        const edit = input().props.onChangeText;
        edit(codeB);
        edit(barcode);
      });
      expect(input().props.value).toBe(barcode);
      await act(async () => {input().props.onSubmitEditing();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenLastCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
        terminalId, barcode,
      });
      expect(renderer.root.findByProps({testID: 'price-lookup-found'})).toBeDefined();
      expect(renderer.root.findByProps({testID: 'price-lookup-amount-unavailable'}))
        .toBeDefined();
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light','dark'] as const)(
  '%s Fiyat Gör offers scoped internal name and exact lookup without forwarding to another route',
  async scheme => {
    const previous = AppState.currentState;
    AppState.currentState = 'active';
    const searchInternalCatalog = jest.fn().mockResolvedValue({
      merchantId, storeId, page:0, limit:20, hasNext:false,
      products:[{id:'e3064b99-cc11-480d-81fa-d624a496510a',
        sku:'A01',description:'Yeşil elma',barcodes:['00123']}],
    });
    const lookupInternalCatalog = jest.fn().mockResolvedValue({
      status:'FOUND', item:{barcode:'00123',stockCode:'A01',description:'Yeşil elma'},
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog, searchInternalCatalog, lookupInternalCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const {renderer,button} = mount(session,selection,scheme);
    const press = (id:string) => button(id)!.props.onPress();
    const type = (query:string) => renderer.root.findByProps({
      testID:'internal-terminal-search-input',
    }).props.onChangeText(query);
    try {
      expect(button('internal-product-search-open')).toBeUndefined();
      await act(async () => {press('price-lookup-load-terminals');});
      expect(button('internal-product-search-open')).toBeUndefined();
      act(() => {press('price-lookup-terminal-' + terminalId);});
      act(() => {press('internal-product-search-open');});
      act(() => {type('elma');});
      expect(searchInternalCatalog).not.toHaveBeenCalled();
      await act(async () => {press('internal-terminal-search-submit');});
      expect(searchInternalCatalog).toHaveBeenCalledWith({
        accessToken:session.accessToken,merchantId,storeId,terminalId,
        query:'elma',page:0,limit:20,
      });
      expect(JSON.stringify(renderer.toJSON())).toContain('Yeşil elma');
      act(() => {press('internal-terminal-exact-mode');});
      act(() => {type('00123');});
      const submit = button('internal-terminal-search-submit')!.props.onPress;
      await act(async () => {submit();});
      expect(lookupInternalCatalog).toHaveBeenCalledWith({
        accessToken:session.accessToken,merchantId,storeId,terminalId,barcode:'00123',
      });
      expect(JSON.stringify(renderer.toJSON())).toContain('Barkod: 00123');
      act(() => {press('internal-product-search-close');});
      expect(renderer.root.findByProps({testID:'price-lookup-barcode'}).props.value).toBe('');
      expect(button('catalog-add-button')).toBeUndefined();
      expect(renderer.root.findByProps({testID:'price-lookup-amount-unavailable'})).toBeDefined();
      act(() => {press('internal-product-search-open');});
      act(() => {renderer.update(<PriceLookupPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test" session={null} selectedStore={null}/>);});
      await act(async () => {submit();});
      expect(JSON.stringify(renderer.toJSON())).not.toContain('Yeşil elma');
      expect(button('internal-product-search-open')).toBeUndefined();
      expect(lookupInternalCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).not.toHaveBeenCalled();
    } finally {
      act(() => renderer.unmount());
      AppState.currentState = previous;
    }
  },
);

test('next barcode clears identity locally, stale reset cannot clear a newer barcode or interrupt a request', async () => {
  const {renderer, button} = mount();
  const input = () => renderer.root.findByProps({testID:'price-lookup-barcode'}).props;
  try {
    await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
    act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
    act(() => {input().onChangeText(barcode);});
    expect(button('internal-product-search-open')).toBeUndefined();
    const oldReset = button('price-lookup-next-barcode')!.props.onPress;
    await act(async () => {input().onSubmitEditing(); oldReset();});
    expect(renderer.root.findByProps({testID:'price-lookup-found'})).toBeDefined();
    const clear = button('price-lookup-next-barcode')!.props.onPress;
    act(() => {clear();});
    expect(input().value).toBe('');
    expect(renderer.root.findAllByProps({testID:'price-lookup-found'})).toHaveLength(0);
    expect(renderer.root.findAllByProps({testID:'price-lookup-notice'})).toHaveLength(0);
    expect(button('price-lookup-search')!.props.disabled).toBe(true);
    act(() => {input().onChangeText('0001');});
    act(() => {clear(); oldReset();});
    expect(input().value).toBe('0001');
    expect(lookupCatalog).toHaveBeenCalledTimes(1);
  } finally {act(() => renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: completed read consumes old Enter and search actions but permits a fresh same-barcode read',
  async scheme => {
    lookupCatalog.mockResolvedValue({status:'NOT_FOUND', item:null});
    const {renderer, button} = mount(session, selection, scheme);
    const input = () => renderer.root.findByProps({testID:'price-lookup-barcode'}).props;
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {input().onChangeText(barcode);});
      const oldEnter = input().onSubmitEditing;
      const oldSearch = button('price-lookup-search')!.props.onPress;
      await act(async () => {oldEnter(); oldSearch();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(renderer.root.findByProps({testID:'price-lookup-notice'}).props.children)
        .toContain('bulunamadı');
      await act(async () => {oldEnter(); oldSearch();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);

      const fresh = button('price-lookup-search')!;
      expect(fresh.props.disabled).toBe(false);
      const secondSearch = fresh.props.onPress;
      await act(async () => {secondSearch();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      await act(async () => {secondSearch(); oldEnter(); oldSearch();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      await act(async () => {input().onSubmitEditing();});
      expect(lookupCatalog).toHaveBeenCalledTimes(3);
      expect(input().value).toBe(barcode);
      expect(renderer.root.findAllByProps({testID:'price-lookup-found'})).toHaveLength(0);
      expect(renderer.root.findByProps({testID:'price-lookup-amount-unavailable'})).toBeDefined();
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: an old network retry stays consumed after a second timeout and after recovery',
  async scheme => {
    lookupCatalog.mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
      .mockRejectedValueOnce(new PosApiFailure('TIMEOUT'));
    const {renderer, button} = mount(session, selection, scheme);
    try {
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {renderer.root.findByProps({testID:'price-lookup-barcode'})
        .props.onChangeText(barcode);});
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      const oldRetry = button('price-lookup-network-retry')!.props.onPress;
      await act(async () => {oldRetry(); oldRetry();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      expect(button('price-lookup-network-retry')!.props.disabled).toBe(false);
      await act(async () => {oldRetry();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      const newRetry = button('price-lookup-network-retry')!.props.onPress;
      await act(async () => {newRetry();});
      expect(lookupCatalog).toHaveBeenCalledTimes(3);
      expect(renderer.root.findAllByProps({testID:'price-lookup-network-recovery'})).toHaveLength(0);
      expect(renderer.root.findByProps({testID:'price-lookup-found'})).toBeDefined();
      await act(async () => {oldRetry(); newRetry();});
      expect(lookupCatalog).toHaveBeenCalledTimes(3);
      expect(renderer.root.findByProps({testID:'price-lookup-found'})).toBeDefined();
      expect(renderer.root.findByProps({testID:'price-lookup-amount-unavailable'})).toBeDefined();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light','dark'] as const)(
  '%s: Fiyat Gör displays only the current local lookup duration',
  async scheme => {
    const {renderer, button} = mount(session, selection, scheme);
    const duration = () => renderer.root.findAllByProps({testID:'price-lookup-duration'})
      .find(node => node.props.accessibilityRole === 'text');
    const input = () => renderer.root.findByProps({testID:'price-lookup-barcode'}).props;
    try {
      expect(duration()).toBeUndefined();
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {input().onChangeText(barcode);});
      expect(duration()).toBeUndefined();
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(duration()?.props.accessibilityLabel)
        .toMatch(/Son sunucu ürün sorgusu yaklaşık \d+ milisaniye/);
      expect(duration()?.props.accessibilityLabel).toContain('Okuyucu süresi dahil değil');
      expect(renderer.root.findByProps({testID:'price-lookup-found'})).toBeDefined();
      expect(renderer.root.findByProps({testID:'price-lookup-amount-unavailable'})).toBeDefined();
      expect(JSON.stringify(renderer.toJSON())).not.toContain('TEST_TOKEN_NEVER_DISPLAY');
      act(() => {button('price-lookup-next-barcode')!.props.onPress();});
      expect(duration()).toBeUndefined();
      expect(input().value).toBe('');
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);

test('local lookup timing distinguishes network failure from authorization denial', async () => {
  lookupCatalog.mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'));
  const {renderer, button} = mount();
  const duration = () => renderer.root.findAllByProps({testID:'price-lookup-duration'});
  try {
    await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
    act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
    act(() => {renderer.root.findByProps({testID:'price-lookup-barcode'})
      .props.onChangeText(barcode);});
    await act(async () => {button('price-lookup-search')!.props.onPress();});
    expect(duration().length).toBeGreaterThan(0);
    expect(lookupCatalog).toHaveBeenCalledTimes(1);
    await act(async () => {button('price-lookup-network-retry')!.props.onPress();});
    expect(duration()).toHaveLength(0);
    expect(lookupCatalog).toHaveBeenCalledTimes(2);
    expect(renderer.root.findAllByProps({testID:'price-lookup-network-recovery'})).toHaveLength(0);
    expect(renderer.root.findAllByProps({testID:'price-lookup-found'})).toHaveLength(0);
  } finally {act(() => renderer.unmount());}
});

test('superseded lookup completion cannot publish timing for a new session', async () => {
  let resolveOld!: (value: {status:'NOT_FOUND';item:null}) => void;
  lookupCatalog.mockImplementationOnce(() => new Promise(resolve => {resolveOld=resolve;}));
  const {renderer, button} = mount();
  const duration = () => renderer.root.findAllByProps({testID:'price-lookup-duration'});
  try {
    await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
    act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
    act(() => {renderer.root.findByProps({testID:'price-lookup-barcode'})
      .props.onChangeText(barcode);});
    act(() => {button('price-lookup-search')!.props.onPress();});
    expect(duration()).toHaveLength(0);
    act(() => renderer.update(<PriceLookupPanel palette={palette}
      baseUrl="https://new.example.test" session={{...session,accessToken:'NEW_TOKEN'}}
      selectedStore={selection}/>));
    await act(async () => {resolveOld({status:'NOT_FOUND',item:null});});
    expect(duration()).toHaveLength(0);
    expect(lookupCatalog).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByProps({testID:'price-lookup-found'})).toHaveLength(0);
  } finally {act(() => renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: Fiyat Gör exposes only the current validated support request code',
  async scheme => {
    const terminalCode = 'abcdef01-2345-4abc-8def-1234567890ab';
    const lookupCode = 'abcdef02-2345-4abc-9def-1234567890ab';
    eligibleTerminals.mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, terminalCode.toUpperCase()));
    lookupCatalog.mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, lookupCode))
      .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, 'RAW_SECRET_NOT_A_UUID'));
    const {renderer, button} = mount(session, selection, scheme);
    const support = () => renderer.root.findAllByProps({testID:'price-lookup-support-code'});
    const snapshot = () => JSON.stringify(renderer.toJSON());
    try {
      expect(support()).toHaveLength(0);
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      expect(support().length).toBeGreaterThan(0);
      expect(snapshot()).toContain('Destek istek kodu: ' + terminalCode);
      await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
      expect(support()).toHaveLength(0);
      act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
      act(() => {renderer.root.findByProps({testID:'price-lookup-barcode'}).props.onChangeText(barcode);});
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(snapshot()).toContain('Destek istek kodu: ' + lookupCode);
      expect(snapshot()).not.toContain(terminalCode);
      expect(renderer.root.findAllByProps({testID:'price-lookup-found'})).toHaveLength(0);
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(support()).toHaveLength(0);
      expect(snapshot()).not.toContain('RAW_SECRET_NOT_A_UUID');
      expect(snapshot()).not.toContain(lookupCode);
      await act(async () => {button('price-lookup-search')!.props.onPress();});
      expect(support()).toHaveLength(0);
      expect(renderer.root.findByProps({testID:'price-lookup-found'})).toBeDefined();
      expect(snapshot()).not.toContain('TEST_TOKEN_NEVER_DISPLAY');
      expect(renderer.root.findByProps({testID:'price-lookup-amount-unavailable'})).toBeDefined();
      expect(eligibleTerminals).toHaveBeenCalledTimes(2);
      expect(lookupCatalog).toHaveBeenCalledTimes(3);
    } finally {act(() => renderer.unmount());}
  },
);

test('old Fiyat Gör HTTP failure cannot publish its support code in a new scope', async () => {
  const oldCode = 'abcdef01-2345-4abc-8def-1234567890ab';
  const newCode = 'abcdef02-2345-4abc-9def-1234567890ab';
  let rejectOld!: (reason: unknown) => void;
  lookupCatalog.mockImplementationOnce(() => new Promise((_resolve, reject) => {rejectOld = reject;}))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN', 403, newCode));
  const {renderer, button} = mount();
  const input = () => renderer.root.findByProps({testID:'price-lookup-barcode'}).props;
  const support = () => renderer.root.findAllByProps({testID:'price-lookup-support-code'});
  const prepare = async () => {
    await act(async () => {button('price-lookup-load-terminals')!.props.onPress();});
    act(() => {button('price-lookup-terminal-' + terminalId)!.props.onPress();});
    act(() => {input().onChangeText(barcode);});
  };
  try {
    await prepare();
    act(() => {button('price-lookup-search')!.props.onPress();});
    expect(support()).toHaveLength(0);
    act(() => renderer.update(<PriceLookupPanel palette={palette}
      baseUrl="https://new.example.test" session={{...session,accessToken:'NEW_TOKEN'}}
      selectedStore={selection}/>));
    await prepare();
    await act(async () => {button('price-lookup-search')!.props.onPress();});
    expect(JSON.stringify(renderer.toJSON())).toContain(newCode);
    await act(async () => {rejectOld(new PosApiFailure('HTTP_ERROR', 503, oldCode));});
    expect(JSON.stringify(renderer.toJSON())).toContain(newCode);
    expect(JSON.stringify(renderer.toJSON())).not.toContain(oldCode);
    act(() => {input().onChangeText('000123');});
    expect(support()).toHaveLength(0);
    act(() => renderer.update(<PriceLookupPanel palette={palette}
      baseUrl="https://pos.example.test" session={session} selectedStore={selection}/>));
    expect(support()).toHaveLength(0);
    expect(lookupCatalog).toHaveBeenCalledTimes(2);
  } finally {act(() => renderer.unmount());}
});

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});

test('Fiyat Gör ignores old foreground read callback and late result before background event',async()=>{
  type State=import('react-native').AppStateStatus;
  const listeners=new Set<(state:State)=>void>();
  const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{listeners.add(listener);return {remove:()=>{listeners.delete(listener);}};});
  const {renderer,button}=mount();
  try{
    await act(async()=>{button('price-lookup-load-terminals')!.props.onPress();});
    act(()=>button('price-lookup-terminal-'+terminalId)!.props.onPress());
    const input=()=>renderer.root.findByProps({testID:'price-lookup-barcode'});
    act(()=>input().props.onChangeText(barcode));
    const stale=button('price-lookup-search')!.props.onPress;
    AppState.currentState='unknown';act(()=>stale());expect(lookupCatalog).not.toHaveBeenCalled();
    AppState.currentState='active';let complete!:(value:unknown)=>void;
    const pending=new Promise(resolve=>{complete=resolve;});lookupCatalog.mockReturnValueOnce(pending);
    act(()=>stale());expect(lookupCatalog).toHaveBeenCalledTimes(1);
    AppState.currentState='unknown';
    await act(async()=>{complete({status:'FOUND',item:{barcode,stockCode:'SKU-A',description:'A'}});await pending;});
    expect(renderer.root.findAllByProps({testID:'price-lookup-found'})).toHaveLength(0);
    act(()=>{for(const fn of [...listeners])fn('unknown');});
    act(()=>{AppState.currentState='active';for(const fn of [...listeners])fn('active');});
    act(()=>stale());expect(lookupCatalog).toHaveBeenCalledTimes(1);
    expect(button('price-lookup-terminal-'+terminalId)).toBeDefined();
    act(()=>input().props.onChangeText(barcode));
    await act(async()=>{button('price-lookup-search')!.props.onPress();});
    expect(lookupCatalog).toHaveBeenCalledTimes(2);
    expect(renderer.root.findAllByProps({testID:'price-lookup-found'}).length).toBeGreaterThan(0);
  }finally{act(()=>renderer.unmount());spy.mockRestore();}
});

test('Fiyat Gör local timing summary excludes failed requests and retires on terminal list refresh',async()=>{
  const subscription=jest.spyOn(AppState,'addEventListener').mockImplementation(()=>({remove:jest.fn()}));
  lookupCatalog.mockRejectedValueOnce(new PosApiFailure('TIMEOUT'));
  const {renderer,button}=mount();
  const summary=()=>renderer.root.findAllByProps({testID:'price-lookup-summary'}).find(n=>n.props.accessibilityRole==='text');
  const input=()=>renderer.root.findByProps({testID:'price-lookup-barcode'}).props;
  try{
    await act(async()=>button('price-lookup-load-terminals')!.props.onPress());
    act(()=>button('price-lookup-terminal-'+terminalId)!.props.onPress());
    act(()=>input().onChangeText(barcode));await act(async()=>button('price-lookup-search')!.props.onPress());
    expect(summary()).toBeUndefined();
    await act(async()=>button('price-lookup-search')!.props.onPress());
    expect(summary()).toBeUndefined();
    await act(async()=>button('price-lookup-search')!.props.onPress());
    expect(summary()?.props.children).toMatch(/\(2\): p50 \d+ ms · p95 \d+ ms/);
    await act(async()=>button('price-lookup-load-terminals')!.props.onPress());
    expect(summary()).toBeUndefined();
  }finally{act(()=>renderer.unmount());subscription.mockRestore();}
});
