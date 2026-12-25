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
const session: PosSessionSnapshot = {
  accessToken: 'jwt-test',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Test'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
};

test('terminal is loaded from verified backend and selected, never typed by UUID', async () => {
  const eligibleTerminals = jest.fn().mockResolvedValue({
    terminals: [{id: terminalId, code: 'POS-01'}],
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onClear = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={session}
        selectedStore={selectedStore}
        lines={[]}
        onAdd={jest.fn()} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()}
        onClear={onClear}
        onReplace={jest.fn()}
      />,
    );
  });
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function');
  expect(renderer.root.findAllByProps({testID: 'catalog-terminal-input'})).toHaveLength(0);
  expect(button('catalog-terminal-load')).toBeDefined();
  expect(button('catalog-search-button')?.props.disabled).toBe(true);
  await act(async () => {button('catalog-terminal-load')!.props.onPress();});
  expect(eligibleTerminals).toHaveBeenCalledWith({
    merchantId, storeId, accessToken: 'jwt-test',
  });
  expect(button('catalog-terminal-choice-' + terminalId)).toBeDefined();
  act(() => {button('catalog-terminal-choice-' + terminalId)!.props.onPress();});
  const barcode = renderer.root.findByProps({testID: 'catalog-barcode-input'});
  expect(barcode.props.submitBehavior).toBe('submit');
  expect(barcode.props.returnKeyType).toBe('done');
  act(() => {barcode.props.onChangeText('8690000000012');});
  expect(button('catalog-search-button')?.props.disabled).toBe(false);
  expect(onClear).toHaveBeenCalled();
  act(() => renderer.unmount());
});

test('empty eligible terminal list keeps barcode request disabled', async () => {
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals: jest.fn().mockResolvedValue({terminals: []}),
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('dark')}
        baseUrl="https://pos.example.test"
        session={session}
        selectedStore={selectedStore}
        lines={[]}
        onAdd={jest.fn()} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()}
        onClear={jest.fn()}
        onReplace={jest.fn()}
      />,
    );
  });
  const load = renderer.root.findAllByProps({testID: 'catalog-terminal-load'})
    .find(node => typeof node.props.onPress === 'function');
  await act(async () => {load!.props.onPress();});
  expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'})).toHaveLength(0);
  const submit = renderer.root.findAllByProps({testID: 'catalog-search-button'})
    .find(node => typeof node.props.onPress === 'function');
  expect(submit?.props.disabled).toBe(true);
  act(() => renderer.unmount());
});

test('quick scan adds only exact matched FOUND barcode once, without payment', async () => {
  const barcode = '8690000000012';
  const onAdd = jest.fn();
  const lookupCatalog = jest.fn().mockResolvedValue({
    status: 'FOUND',
    item: {barcode, stockCode: 'SKU-12', description: 'Test Item'},
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals: jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    }),
    lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={session}
        selectedStore={selectedStore}
        lines={[]}
        onAdd={onAdd} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()}
        onClear={jest.fn()}
        onReplace={jest.fn()}
      />,
    );
  });
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!;
  await act(async () => {button('catalog-terminal-load').props.onPress();});
  act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
  act(() => {button('catalog-quick-scan-toggle').props.onPress();});
  expect(button('catalog-quick-scan-toggle').props.accessibilityState.checked).toBe(true);
  expect(renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.submitBehavior)
    .toBe('submit');
  act(() => {
    renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.onChangeText(barcode);
  });
  await act(async () => {
    const scan = renderer.root.findByProps({testID: 'catalog-barcode-input'});
    scan.props.onSubmitEditing();
    scan.props.onSubmitEditing();
  });
  expect(lookupCatalog).toHaveBeenCalledTimes(1);
  expect(lookupCatalog).toHaveBeenCalledWith({
    merchantId, storeId, terminalId, barcode, accessToken: 'jwt-test',
  });
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onAdd).toHaveBeenCalledWith({
    barcode, stockCode: 'SKU-12', description: 'Test Item',
  });
  expect(renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.value).toBe('');
  act(() => renderer.unmount());
});

test('quick scan never adds a mismatching or unverified provider product', async () => {
  const onAdd = jest.fn();
  const scanned = '8690000000012';
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals: jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    }),
    lookupCatalog: jest.fn().mockResolvedValue({
      status: 'FOUND',
      item: {barcode: '8690000099999', stockCode: 'OTHER', description: 'Wrong Item'},
    }),
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel
        palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={session}
        selectedStore={selectedStore}
        lines={[]}
        onAdd={onAdd} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()}
        onClear={jest.fn()}
        onReplace={jest.fn()}
      />,
    );
  });
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!;
  await act(async () => {button('catalog-terminal-load').props.onPress();});
  act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
  act(() => {button('catalog-quick-scan-toggle').props.onPress();});
  act(() => {
    renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.onChangeText(scanned);
  });
  await act(async () => {
    renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.onSubmitEditing();
  });
  expect(onAdd).not.toHaveBeenCalled();
  expect(renderer.root.findAllByProps({testID: 'catalog-found-item'})).toHaveLength(0);
  act(() => renderer.unmount());
});


test('rapid terminal load double tap is one request and clears basket once', async () => {
  let resolve!: (value: {terminals: {id: string; code: string}[]}) => void;
  const eligibleTerminals = jest.fn().mockImplementation(() =>
    new Promise(done => {resolve = done;}));
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onClear = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette('light')}
        baseUrl="https://pos.example.test" session={session}
        selectedStore={selectedStore} lines={[]}
        onAdd={jest.fn()} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()} onClear={onClear} onReplace={jest.fn()}/>,
    );
  });
  const button = renderer.root.findAllByProps({testID: 'catalog-terminal-load'})
    .find(n => typeof n.props.onPress === 'function')!;
  act(() => {button.props.onPress(); button.props.onPress();});
  expect(eligibleTerminals).toHaveBeenCalledTimes(1);
  expect(onClear).toHaveBeenCalledTimes(1);
  await act(async () => {resolve({terminals: [{id: terminalId, code: 'POS-01'}]});});
  expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'}).length)
    .toBeGreaterThan(0);
  act(() => renderer.unmount());
});

test('pending terminal list from former session never reappears after logout', async () => {
  let resolve!: (value: {terminals: {id: string; code: string}[]}) => void;
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals: jest.fn().mockImplementation(() =>
      new Promise(done => {resolve = done;})),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const callbacks = {
    onAdd: jest.fn(), onBatchAdd: jest.fn(), onQuantity: jest.fn(),
    onClear: jest.fn(), onReplace: jest.fn(),
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={session} selectedStore={selectedStore} lines={[]}
        {...callbacks}/>,
    );
  });
  const btn = renderer.root.findAllByProps({testID: 'catalog-terminal-load'})
    .find(n => typeof n.props.onPress === 'function')!;
  act(() => {
    btn.props.onPress();
    renderer.update(
      <CatalogPanel palette={getPosPalette('light')}
        baseUrl="https://pos.example.test"
        session={null} selectedStore={null} lines={[]}
        {...callbacks}/>,
    );
  });
  await act(async () => {resolve({terminals: [{id: terminalId, code: 'POS-01'}]});});
  expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'catalog-locked'}).length)
    .toBeGreaterThan(0);
  act(() => renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: verified FOUND product has complete TalkBack summary, separate authorized add action',
  async scheme => {
    const barcode = '8690000000012';
    const description = 'Uzun ürün adı TalkBack tarafından bütünüyle okunur';
    const onAdd = jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals: jest.fn().mockResolvedValue({
        terminals: [{id: terminalId, code: 'POS-01'}],
      }),
      lookupCatalog: jest.fn().mockResolvedValue({
        status: 'FOUND', item: {barcode, stockCode: 'SKU-12', description},
      }),
    } as unknown as ReturnType<typeof createPosApiClient>);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const props = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, selectedStore, lines: [] as const,
      onAdd, onBatchAdd: jest.fn(), onQuantity: jest.fn(),
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props} />);});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.onChangeText(barcode);
      });
      await act(async () => {button('catalog-search-button').props.onPress();});
      const summary = renderer.root.findByProps({testID: 'catalog-found-summary'});
      expect(summary.props.accessible).toBe(true);
      expect(summary.props.accessibilityRole).toBe('text');
      expect(summary.props.accessibilityLabel).toBe(
        description + ', stok kodu SKU-12, barkod ' + barcode +
        '. Fiyat ve stok doğrulanmadı.');
      expect(button('catalog-add-button').props.accessibilityRole).toBe('button');
      expect(onAdd).not.toHaveBeenCalled();
      expect(JSON.stringify(renderer.toJSON())).not.toContain('Ödeme onaylandı');
      // Scope revoke hides the identity and the action without re-querying.
      act(() => {renderer.update(<CatalogPanel {...props} session={null} selectedStore={null} />);});
      expect(renderer.root.findAllByProps({testID: 'catalog-found-summary'})).toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'catalog-add-button'})).toHaveLength(0);
      expect(onAdd).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: delayed Catalog FOUND from the previous authorized store cannot leak after store switch',
  async scheme => {
    const otherStoreId = 'bd47d7e1-a1ec-4f37-9cf0-7b5b7935c999';
    const bothStores: PosSessionSnapshot = {
      ...session,
      context: {userId, merchants: [{
        id: merchantId, name: 'Market', role: 'CASHIER',
        stores: [
          {id: storeId, name: 'Merkez', code: 'MERKEZ'},
          {id: otherStoreId, name: 'Şube', code: 'SUBE'},
        ],
      }]},
    };
    let settle!: (value: {
      status: 'FOUND'; item: {barcode: string; stockCode: string; description: string};
    }) => void;
    const lookupCatalog = jest.fn().mockImplementation(() =>
      new Promise(resolve => {settle = resolve;}));
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals: jest.fn().mockResolvedValue({
        terminals: [{id: terminalId, code: 'POS-01'}],
      }),
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onAdd = jest.fn();
    const common = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session: bothStores, lines: [] as const,
      onAdd, onBatchAdd: jest.fn(), onQuantity: jest.fn(),
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel {...common} selectedStore={selectedStore}/>);
    });
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const scanned = '0869000000001';
    try {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onChangeText(scanned);
      });
      act(() => {button('catalog-search-button').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      // Both stores are authorized, but old store A identity must not become B's.
      act(() => {renderer.update(<CatalogPanel {...common}
        selectedStore={{...selectedStore, storeId: otherStoreId}}/>);});
      await act(async () => {settle({status: 'FOUND', item: {
        barcode: scanned, stockCode: 'OLD', description: 'STORE A ONLY',
      }});});
      expect(renderer.root.findAllByProps({testID: 'catalog-found-summary'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'catalog-add-button'}))
        .toHaveLength(0);
      expect(onAdd).not.toHaveBeenCalled();
      expect(JSON.stringify(renderer.toJSON())).not.toContain('STORE A ONLY');
      expect(JSON.stringify(renderer.toJSON())).not.toContain('jwt-test');
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: equivalent store selection rerender retains Kasa scanner context; a new store resets it',
  async scheme => {
    const anotherStoreId = '85cda18d-9142-40f2-89f7-87494f969a60';
    const twoStores: PosSessionSnapshot = {
      ...session, context: {userId, merchants: [{
        id: merchantId, name: 'Market', role: 'CASHIER',
        stores: [
          {id: storeId, name: 'Merkez', code: 'MERKEZ'},
          {id: anotherStoreId, name: 'Şube', code: 'SUBE'},
        ],
      }]},
    };
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onAdd = jest.fn();
    const props = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session: twoStores, selectedStore,
      lines: [] as const, onAdd, onBatchAdd: jest.fn(),
      onQuantity: jest.fn(), onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const scanned = '8690000000012';
    try {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {button('catalog-quick-scan-toggle').props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onChangeText(scanned);
        renderer.root.findByProps({testID: 'basket-search-input'})
          .props.onChangeText('süt');
        button('basket-sort-name').props.onPress();
      });
      expect(button('catalog-quick-scan-toggle').props.accessibilityState.checked)
        .toBe(true);
      expect(button('catalog-search-button').props.disabled).toBe(false);

      // A new object with the same trusted IDs must NOT destroy active input.
      act(() => {renderer.update(<CatalogPanel {...props}
        selectedStore={{...selectedStore,
          merchantName: 'LOCAL LABEL', storeName: 'LOCAL LABEL'}}/>);});
      expect(renderer.root.findByProps({testID: 'catalog-verified-store-label'})
        .props.children).toBe('Market / Merkez');
      expect(renderer.root.findByProps({testID: 'catalog-barcode-input'})
        .props.value).toBe(scanned);
      expect(renderer.root.findByProps({testID: 'basket-search-input'})
        .props.value).toBe('süt');
      expect(button('basket-sort-name').props.accessibilityState.checked)
        .toBe(true);
      expect(button('catalog-quick-scan-toggle').props.accessibilityState.checked)
        .toBe(true);
      expect(button('catalog-search-button').props.disabled).toBe(false);
      expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'}).length)
        .toBeGreaterThan(0);
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(onAdd).not.toHaveBeenCalled();

      // A genuinely different *authorized* store with same session must reset.
      act(() => {renderer.update(<CatalogPanel {...props}
        selectedStore={{...selectedStore, storeId: anotherStoreId}}/>);});
      expect(renderer.root.findByProps({testID: 'catalog-verified-store-label'})
        .props.children).toBe('Market / Şube');
      expect(renderer.root.findByProps({testID: 'catalog-barcode-input'})
        .props.value).toBe('');
      expect(renderer.root.findByProps({testID: 'basket-search-input'})
        .props.value).toBe('');
      expect(button('basket-sort-entered').props.accessibilityState.checked)
        .toBe(true);
      expect(button('catalog-quick-scan-toggle').props.accessibilityState.checked)
        .toBe(false);
      expect(button('catalog-search-button').props.disabled).toBe(true);
      expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'}))
        .toHaveLength(0);
      expect(onAdd).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: quick-scan network failure allows only one explicit read-only retry, never auto-add',
  async scheme => {
    const scanned = '8690000000012';
    const onAdd = jest.fn();
    const lookupCatalog = jest.fn()
      .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
      .mockResolvedValueOnce({status: 'FOUND', item: {
        barcode: scanned, stockCode: 'SKU-12', description: 'Süt 1 L',
      }});
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals: jest.fn().mockResolvedValue({
        terminals: [{id: terminalId, code: 'POS-01'}],
      }),
      lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const props = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, selectedStore, lines: [] as const,
      onAdd, onBatchAdd: jest.fn(), onQuantity: jest.fn(),
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}/>);});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {button('catalog-quick-scan-toggle').props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onChangeText(scanned);
      });
      await act(async () => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onSubmitEditing();
      });
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(onAdd).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'catalog-network-notice'}).length)
        .toBeGreaterThan(0);
      const retry = button('catalog-network-retry');
      expect(retry.props.disabled).toBe(false);
      await act(async () => {retry.props.onPress(); retry.props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(2);
      expect(onAdd).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'catalog-found-summary'}).length)
        .toBeGreaterThan(0);
      expect(renderer.root.findAllByProps({testID: 'catalog-network-recovery'}))
        .toHaveLength(0);
      expect(renderer.root.findByProps({testID: 'catalog-barcode-input'}).props.value)
        .toBe(scanned);
      // Authentication revoke must hide even a previously visible retry/result.
      act(() => {renderer.update(<CatalogPanel {...props}
        session={null} selectedStore={null}/>);});
      expect(renderer.root.findAllByProps({testID: 'catalog-network-recovery'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'catalog-found-summary'}))
        .toHaveLength(0);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light','dark'] as const)(
  '%s: stale native barcode submit and search cannot query prior JWT or origin',
  async scheme => {
    const lookupCatalog=jest.fn().mockResolvedValue({status:'NOT_FOUND'});
    const eligibleTerminals=jest.fn().mockResolvedValue({
      terminals:[{id:terminalId,code:'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      lookupCatalog,eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const common={
      palette:getPosPalette(scheme),selectedStore,lines:[] as const,
      onAdd:jest.fn(),onBatchAdd:jest.fn(),onQuantity:jest.fn(),
      onClear:jest.fn(),onReplace:jest.fn(),
    };
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    act(()=>{renderer=ReactTestRenderer.create(<CatalogPanel {...common}
      session={session} baseUrl="https://old-pos.example.test"/>);});
    const button=(id:string)=>renderer.root.findAllByProps({testID:id})
      .find(node=>typeof node.props.onPress==='function')!;
    try {
      await act(async()=>{button('catalog-terminal-load').props.onPress();});
      act(()=>{button('catalog-terminal-choice-'+terminalId).props.onPress();});
      act(()=>{renderer.root.findByProps({
        testID:'catalog-barcode-input',
      }).props.onChangeText('8690000000012');});
      const oldSubmit=renderer.root.findByProps({
        testID:'catalog-barcode-input',
      }).props.onSubmitEditing;
      const oldSearch=button('catalog-search-button').props.onPress;
      const newSession={...session,accessToken:'new-session-jwt'};
      act(()=>{renderer.update(<CatalogPanel {...common} session={newSession}
        baseUrl="https://new-pos.example.test"/>);});
      await act(async()=>{oldSubmit(); oldSearch();});
      expect(lookupCatalog).not.toHaveBeenCalled();
      // Current scoped screen continues to allow a newly loaded terminal
      // and a fresh, explicitly entered barcode to be queried.
      await act(async()=>{button('catalog-terminal-load').props.onPress();});
      act(()=>{button('catalog-terminal-choice-'+terminalId).props.onPress();});
      act(()=>{renderer.root.findByProps({
        testID:'catalog-barcode-input',
      }).props.onChangeText('8690000000012');});
      await act(async()=>{button('catalog-search-button').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken:'new-session-jwt',merchantId,storeId,terminalId,
        barcode:'8690000000012',
      });
      expect(jest.mocked(createPosApiClient).mock.calls.at(-1)?.[0].baseUrl)
        .toBe('https://new-pos.example.test');
    } finally {act(()=>renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: stale terminal-load press after session and origin change is inert',
  async scheme => {
    const eligibleTerminals=jest.fn().mockResolvedValue({
      terminals:[{id:terminalId,code:'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onClear=jest.fn();
    const common={
      palette:getPosPalette(scheme),
      selectedStore,lines:[] as const,
      onAdd:jest.fn(),onBatchAdd:jest.fn(),onQuantity:jest.fn(),
      onClear,onReplace:jest.fn(),
    };
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    act(()=>{renderer=ReactTestRenderer.create(<CatalogPanel {...common}
      baseUrl="https://pos.example.test" session={session}/>);});
    try {
      const stale=renderer.root.findAllByProps({testID:'catalog-terminal-load'})
        .find(n=>typeof n.props.onPress==='function')!.props.onPress;
      act(()=>{renderer.update(<CatalogPanel {...common}
        baseUrl="https://new-pos.example.test"
        session={{...session,accessToken:'new-jwt-test'}}/>);});
      await act(async()=>{stale();});
      expect(eligibleTerminals).not.toHaveBeenCalled();
      expect(onClear).not.toHaveBeenCalled();
      const current=renderer.root.findAllByProps({testID:'catalog-terminal-load'})
        .find(n=>typeof n.props.onPress==='function')!;
      await act(async()=>{current.props.onPress();});
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(eligibleTerminals).toHaveBeenCalledWith({
        merchantId,storeId,accessToken:'new-jwt-test',
      });
    } finally {act(()=>renderer.unmount());}
  },
);

test('old terminal-selection callback cannot clear new operator basket',async()=>{
  const eligibleTerminals=jest.fn().mockResolvedValue({
    terminals:[{id:terminalId,code:'POS-01'}],
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onClear=jest.fn();
  const common={
    palette:getPosPalette('light'),baseUrl:'https://pos.example.test',
    selectedStore,lines:[] as const,
    onAdd:jest.fn(),onBatchAdd:jest.fn(),onQuantity:jest.fn(),
    onClear,onReplace:jest.fn(),
  };
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(
    <CatalogPanel {...common} session={session}/>,
  );});
  try {
    const load=renderer.root.findAllByProps({testID:'catalog-terminal-load'})
      .find(n=>typeof n.props.onPress==='function')!;
    await act(async()=>{load.props.onPress();});
    const staleChoice=renderer.root.findAllByProps({
      testID:'catalog-terminal-choice-'+terminalId,
    }).find(n=>typeof n.props.onPress==='function')!.props.onPress;
    const clearsBefore=onClear.mock.calls.length;
    act(()=>{renderer.update(<CatalogPanel {...common}
      session={{...session,accessToken:'new-jwt-test'}}/>);});
    act(()=>{staleChoice();});
    expect(onClear).toHaveBeenCalledTimes(clearsBefore);
    expect(renderer.root.findAllByProps({
      testID:'catalog-terminal-choice-'+terminalId,
    })).toHaveLength(0);
  } finally {act(()=>renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: old barcode input and quick-scan switch cannot modify replacement session',
  async scheme => {
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const props = {
      palette: getPosPalette(scheme),
      selectedStore, lines: [] as const,
      onAdd: jest.fn(), onBatchAdd: jest.fn(), onQuantity: jest.fn(),
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel {...props} session={session}
        baseUrl="https://old-pos.example.test"/>,
    );});
    const findButton = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {findButton('catalog-terminal-load').props.onPress();});
      act(() => {findButton('catalog-terminal-choice-' + terminalId).props.onPress();});
      const staleEdit = renderer.root.findByProps({
        testID: 'catalog-barcode-input',
      }).props.onChangeText;
      const staleToggle = findButton('catalog-quick-scan-toggle').props.onPress;
      act(() => {renderer.update(<CatalogPanel {...props}
        session={{...session, accessToken: 'next-jwt'}}
        baseUrl="https://new-pos.example.test"/>);});
      act(() => {staleEdit('8690000000012'); staleToggle();});
      expect(renderer.root.findByProps({
        testID: 'catalog-barcode-input',
      }).props.value).toBe('');
      expect(findButton('catalog-quick-scan-toggle')
        .props.accessibilityState.checked).toBe(false);
      await act(async () => {findButton('catalog-terminal-load').props.onPress();});
      act(() => {findButton('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {renderer.root.findByProps({
        testID: 'catalog-barcode-input',
      }).props.onChangeText('8690000000012');});
      act(() => {findButton('catalog-quick-scan-toggle').props.onPress();});
      expect(renderer.root.findByProps({
        testID: 'catalog-barcode-input',
      }).props.value).toBe('8690000000012');
      expect(findButton('catalog-quick-scan-toggle')
        .props.accessibilityState.checked).toBe(true);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: stale FOUND add callback cannot place previous identity in replacement scope',
  async scheme => {
    const barcode = '8690000000012';
    const onAdd = jest.fn();
    const lookupCatalog = jest.fn().mockResolvedValue({
      status: 'FOUND', item: {barcode, stockCode: 'SKU-12', description: 'Ürün'},
    });
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const shared = {
      palette: getPosPalette(scheme), selectedStore, lines: [] as const,
      onAdd, onBatchAdd: jest.fn(), onQuantity: jest.fn(),
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...shared}
      session={session} baseUrl="https://old.example.test"/>);});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const scan = async () => {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {renderer.root.findByProps({testID: 'catalog-barcode-input'})
        .props.onChangeText(barcode);});
      await act(async () => {button('catalog-search-button').props.onPress();});
    };
    try {
      await scan();
      const staleAdd = button('catalog-add-button').props.onPress;
      act(() => {renderer.update(<CatalogPanel {...shared}
        session={{...session, accessToken: 'NEW_AUTH_TOKEN'}}
        baseUrl="https://new.example.test"/>);});
      act(() => {staleAdd();});
      expect(onAdd).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'catalog-notice'})).toHaveLength(0);
      await scan();
      act(() => {button('catalog-add-button').props.onPress();});
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(onAdd).toHaveBeenCalledWith({
        barcode, stockCode: 'SKU-12', description: 'Ürün',
      });
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: old Catalog terminal controls cannot revive a list after HTTPS A-B-A',
  async scheme => {
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onClear = jest.fn();
    const palette = getPosPalette(scheme);
    const render = (baseUrl: string) =>
      <CatalogPanel palette={palette} baseUrl={baseUrl}
        session={session} selectedStore={selectedStore} lines={[]}
        onAdd={jest.fn()} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()} onClear={onClear} onReplace={jest.fn()}/>;
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(render('https://a-pos.test'));});
    const press = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      const oldChoice = press('catalog-terminal-choice-' + terminalId).props.onPress;
      const oldLoad = press('catalog-terminal-load').props.onPress;
      const clearCount = onClear.mock.calls.length;
      act(() => {renderer.update(render('https://b-pos.test'));});
      act(() => {renderer.update(render('https://a-pos.test'));});
      expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'}))
        .toHaveLength(0);
      await act(async () => {oldChoice(); oldLoad();});
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
      expect(onClear).toHaveBeenCalledTimes(clearCount);
      expect(press('catalog-search-button').props.disabled).toBe(true);
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      expect(eligibleTerminals).toHaveBeenCalledTimes(2);
      act(() => {press('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onChangeText('8690000000012');
      });
      expect(press('catalog-search-button').props.disabled).toBe(false);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: Catalog refuses old candidate onPress during and after terminal-list refresh',
  async scheme => {
    let finish!: (value: {terminals: {id: string; code: string}[]}) => void;
    const eligibleTerminals = jest.fn()
      .mockResolvedValueOnce({terminals: [{id: terminalId, code: 'POS-01'}]})
      .mockImplementationOnce(() => new Promise(resolve => {finish = resolve;}));
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onClear = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette(scheme)}
        baseUrl="https://a-pos.test" session={session}
        selectedStore={selectedStore} lines={[]}
        onAdd={jest.fn()} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()} onClear={onClear} onReplace={jest.fn()}/>,
    );});
    const press = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      const staleChoice = press('catalog-terminal-choice-' + terminalId).props.onPress;
      act(() => {press('catalog-terminal-load').props.onPress();});
      const afterRefreshClear = onClear.mock.calls.length;
      act(() => {staleChoice();});
      expect(onClear).toHaveBeenCalledTimes(afterRefreshClear);
      expect(press('catalog-search-button').props.disabled).toBe(true);
      await act(async () => {finish({terminals: [{id: terminalId, code: 'POS-01'}]});});
      act(() => {staleChoice();});
      expect(onClear).toHaveBeenCalledTimes(afterRefreshClear);
      expect(press('catalog-search-button').props.disabled).toBe(true);
      act(() => {press('catalog-terminal-choice-' + terminalId).props.onPress();});
      expect(onClear).toHaveBeenCalledTimes(afterRefreshClear + 1);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: Catalog stale T1 native search and selection stay inert after T1-T2-T1',
  async scheme => {
    const t2 = 'ce58c51b-b75b-437c-8f2c-8e4ad4b2f325';
    const code = '8690000000012';
    const read = jest.fn().mockResolvedValue({status: 'NOT_FOUND'});
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}, {id: t2, code: 'POS-02'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog: read,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onClear = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test" session={session}
        selectedStore={selectedStore} lines={[]}
        onAdd={jest.fn()} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()} onClear={onClear} onReplace={jest.fn()}/>,
    );});
    const press = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const input = () => renderer.root.findByProps({testID: 'catalog-barcode-input'});
    try {
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      const preChoiceEdit = input().props.onChangeText;
      act(() => {
        press('catalog-terminal-choice-' + terminalId).props.onPress();
        preChoiceEdit(code);
      });
      expect(input().props.value).toBe(code);
      act(() => {preChoiceEdit('9999999999999');});
      expect(input().props.value).toBe(code);
      const staleEnter = input().props.onSubmitEditing;
      const staleSearch = press('catalog-search-button').props.onPress;
      const staleEdit = input().props.onChangeText;
      const stalePickT2 = press('catalog-terminal-choice-' + t2).props.onPress;

      // The same authorized session, store, list and T1 ID recur.
      // Old native callbacks must not survive the intermediate T2 choice.
      act(() => {press('catalog-terminal-choice-' + t2).props.onPress();});
      act(() => {press('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {input().props.onChangeText(code);});
      await act(async () => {
        staleEnter();
        staleSearch();
        staleEdit('9999999999999');
        stalePickT2();
      });
      expect(read).not.toHaveBeenCalled();
      expect(input().props.value).toBe(code);
      expect(press('catalog-search-button').props.disabled).toBe(false);

      await act(async () => {press('catalog-search-button').props.onPress();});
      expect(read).toHaveBeenCalledTimes(1);
      expect(read).toHaveBeenLastCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
        terminalId, barcode: code,
      });
      act(() => {press('catalog-terminal-choice-' + t2).props.onPress();});
      act(() => {input().props.onChangeText(code);});
      await act(async () => {input().props.onSubmitEditing();});
      expect(read).toHaveBeenCalledTimes(2);
      expect(read).toHaveBeenLastCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
        terminalId: t2, barcode: code,
      });
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);


test.each([["light","UNAUTHORIZED","Oturum geçersiz"],["light","FORBIDDEN","terminal yetkisi doğrulanamadı"],["light","TIMEOUT","Sunucuya ulaşılamadı"],["light","NETWORK_UNAVAILABLE","Sunucuya ulaşılamadı"],["light","CONFIGURATION","HTTPS adresi"],["light","INVALID_RESPONSE","terminal listesi doğrulanamadı"],["light","HTTP_ERROR","terminal listesi yüklenemedi"],["dark","UNAUTHORIZED","Oturum geçersiz"],["dark","FORBIDDEN","terminal yetkisi doğrulanamadı"],["dark","TIMEOUT","Sunucuya ulaşılamadı"],["dark","NETWORK_UNAVAILABLE","Sunucuya ulaşılamadı"],["dark","CONFIGURATION","HTTPS adresi"],["dark","INVALID_RESPONSE","terminal listesi doğrulanamadı"],["dark","HTTP_ERROR","terminal listesi yüklenemedi"]] as const)(
  '%s: Kasa terminal list %s fails closed and deliberate retry recovers',
  async (scheme, failure, notice) => {
    const getTerminals = jest.fn()
      .mockRejectedValueOnce(new PosApiFailure(failure))
      .mockResolvedValue({terminals: [{id: terminalId, code: 'POS-01'}]});
    const lookupCatalog = jest.fn().mockResolvedValue({status: 'NOT_FOUND'});
    const onAdd = jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals: getTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test"
        session={session} selectedStore={selectedStore} lines={[]}
        onAdd={onAdd} onBatchAdd={jest.fn()} onQuantity={jest.fn()}
        onClear={jest.fn()} onReplace={jest.fn()}/>,
    );});
    const press = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(n => typeof n.props.onPress === 'function')!;
    try {
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      expect(getTerminals).toHaveBeenCalledTimes(1);
      expect(getTerminals).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
      });
      expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'}))
        .toHaveLength(0);
      expect(press('catalog-search-button').props.disabled).toBe(true);
      expect(renderer.root.findByProps({testID: 'catalog-notice'})
        .props.children).toContain(notice);
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(onAdd).not.toHaveBeenCalled();

      // Recovery must be a new explicit load, never a fabricated terminal.
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      expect(getTerminals).toHaveBeenCalledTimes(2);
      act(() => {press('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {
        renderer.root.findByProps({testID: 'catalog-barcode-input'})
          .props.onChangeText('8690000000012');
      });
      expect(press('catalog-search-button').props.disabled).toBe(false);
      await act(async () => {press('catalog-search-button').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId, terminalId,
        barcode: '8690000000012',
      });
      expect(onAdd).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: Kasa terminal switch retires old barcode and requires a fresh scan',
  async scheme => {
    const t2 = '5ab61039-bf1d-44ef-bb54-37b0f159a344';
    const firstBarcode = '8690000000012';
    const secondBarcode = '8690000000013';
    const lookupCatalog = jest.fn().mockResolvedValue({status: 'NOT_FOUND'});
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}, {id: t2, code: 'POS-02'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onAdd = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test" session={session}
        selectedStore={selectedStore} lines={[]}
        onAdd={onAdd} onBatchAdd={jest.fn()} onQuantity={jest.fn()}
        onClear={jest.fn()} onReplace={jest.fn()}/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(n => typeof n.props.onPress === 'function')!;
    const input = () => renderer.root.findByProps({testID: 'catalog-barcode-input'});
    try {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      // Keyboard-wedge text in the same React batch as first selection remains
      // legitimate; no price, stock, payment, SDK or device binding is asserted.
      const initialInput = input().props.onChangeText;
      act(() => {
        button('catalog-terminal-choice-' + terminalId).props.onPress();
        initialInput(firstBarcode);
      });
      expect(input().props.value).toBe(firstBarcode);
      expect(button('catalog-search-button').props.disabled).toBe(false);
      const oldEnter = input().props.onSubmitEditing;
      const oldSearch = button('catalog-search-button').props.onPress;
      const oldEdit = input().props.onChangeText;

      act(() => {button('catalog-terminal-choice-' + t2).props.onPress();});
      expect(input().props.value).toBe('');
      expect(button('catalog-search-button').props.disabled).toBe(true);
      await act(async () => {
        oldEnter();
        oldSearch();
        oldEdit(firstBarcode);
      });
      expect(lookupCatalog).not.toHaveBeenCalled();
      expect(input().props.value).toBe('');

      act(() => {input().props.onChangeText(secondBarcode);});
      expect(button('catalog-search-button').props.disabled).toBe(false);
      await act(async () => {button('catalog-search-button').props.onPress();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId,
        terminalId: t2, barcode: secondBarcode,
      });

      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      expect(input().props.value).toBe('');
      expect(button('catalog-search-button').props.disabled).toBe(true);
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(onAdd).not.toHaveBeenCalled();
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: in-place token rotation revokes delayed Kasa FOUND and native events',
  async scheme => {
    const auth = {...session}; // Deliberately reused JS pointer across auth rotation.
    const scanned = '8690000000012';
    let settle!: (data: {
      status: 'FOUND'; item: {barcode: string; stockCode: string; description: string};
    }) => void;
    const lookupCatalog = jest.fn().mockImplementation(
      () => new Promise(resolve => {settle = resolve;}),
    );
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-01'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals, lookupCatalog,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onAdd = jest.fn();
    const common = {
      palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      selectedStore, lines: [] as const, onAdd,
      onBatchAdd: jest.fn(), onQuantity: jest.fn(),
      onClear: jest.fn(), onReplace: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel {...common} session={auth}/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const input = () => renderer.root.findByProps({testID: 'catalog-barcode-input'});
    try {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {button('catalog-quick-scan-toggle').props.onPress();});
      act(() => {input().props.onChangeText(scanned);});
      const oldEnter = input().props.onSubmitEditing;
      const oldSearch = button('catalog-search-button').props.onPress;
      const oldEdit = input().props.onChangeText;
      act(() => {oldEnter();});
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(lookupCatalog).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId, terminalId,
        barcode: scanned,
      });

      // No React commit between token mutation and the old HTTP completion.
      // The old bearer must never create a new-authority basket identity.
      auth.accessToken = 'ROTATED_KASA_TEST_TOKEN';
      await act(async () => {settle({status: 'FOUND', item: {
        barcode: scanned, stockCode: 'OLD_TOKEN', description: 'Former auth',
      }});});
      expect(onAdd).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'catalog-found-summary'}))
        .toHaveLength(0);
      expect(renderer.root.findAllByProps({testID: 'catalog-notice'}))
        .toHaveLength(0);
      await act(async () => {
        oldEnter();
        oldSearch();
        oldEdit('8690000000013');
      });
      expect(lookupCatalog).toHaveBeenCalledTimes(1);
      expect(onAdd).not.toHaveBeenCalled();

      // Same object, same store and origin, but a NEW bearer is a new scope.
      act(() => {renderer.update(<CatalogPanel {...common} session={auth}/>);});
      expect(renderer.root.findAllByProps({testID: 'catalog-terminal-choices'}))
        .toHaveLength(0);
      expect(button('catalog-search-button').props.disabled).toBe(true);
      expect(input().props.value).toBe('');
      expect(eligibleTerminals).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: same-terminal barcode A-B-A retires old quick-scan Enter/search intents',
  async scheme => {
    const codeA = '8690000000012';
    const codeB = '8690000000013';
    const onAdd = jest.fn();
    const read = jest.fn().mockResolvedValue({
      status: 'FOUND',
      item: {barcode: codeA, stockCode: 'SKU-A', description: 'A'},
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals: jest.fn().mockResolvedValue({
        terminals: [{id: terminalId, code: 'POS-01'}],
      }),
      lookupCatalog: read,
    } as unknown as ReturnType<typeof createPosApiClient>);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test" session={session}
        selectedStore={selectedStore} lines={[]}
        onAdd={onAdd} onBatchAdd={jest.fn()} onQuantity={jest.fn()}
        onClear={jest.fn()} onReplace={jest.fn()}/>,
    );});
    const press = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const input = () => renderer.root.findByProps({testID: 'catalog-barcode-input'});
    try {
      await act(async () => {press('catalog-terminal-load').props.onPress();});
      act(() => {press('catalog-terminal-choice-' + terminalId).props.onPress();});
      act(() => {press('catalog-quick-scan-toggle').props.onPress();});
      act(() => {input().props.onChangeText(codeA);});
      const oldEnter = input().props.onSubmitEditing;
      const oldSearch = press('catalog-search-button').props.onPress;
      const oldEdit = input().props.onChangeText;
      // Same terminal/store/session, only input intent changes then returns.
      act(() => {input().props.onChangeText(codeB);});
      act(() => {input().props.onChangeText(codeA);});
      expect(input().props.value).toBe(codeA);
      await act(async () => {
        oldEnter();
        oldSearch();
        oldEdit(codeB);
      });
      expect(read).not.toHaveBeenCalled();
      expect(onAdd).not.toHaveBeenCalled();
      expect(input().props.value).toBe(codeA);

      // Multiple native input events before React repaint must be accepted.
      act(() => {
        const currentEdit = input().props.onChangeText;
        currentEdit(codeB);
        currentEdit(codeA);
      });
      expect(input().props.value).toBe(codeA);
      await act(async () => {input().props.onSubmitEditing();});
      expect(read).toHaveBeenCalledTimes(1);
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(onAdd).toHaveBeenCalledWith({
        barcode: codeA, stockCode: 'SKU-A', description: 'A',
      });
      expect(input().props.value).toBe('');
      expect(press('catalog-search-button').props.disabled).toBe(true);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)('Kasa %s shows only a current validated read support code', async theme => {
  const code = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
  const eligibleTerminals = jest.fn()
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, code))
    .mockResolvedValue({terminals: [{id: terminalId, code: 'POS-01'}]});
  const lookupCatalog = jest.fn()
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, 'RAW_SECRET'))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, code))
    .mockResolvedValue({status: 'NOT_FOUND'});
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals, lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onAdd = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CatalogPanel palette={getPosPalette(theme)}
        baseUrl="https://pos.example.test" session={session}
        selectedStore={selectedStore} lines={[]}
        onAdd={onAdd} onBatchAdd={jest.fn()}
        onQuantity={jest.fn()} onClear={jest.fn()} onReplace={jest.fn()}/>,
    );
  });
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!;
  const support = () => renderer.root.findAllByProps({testID: 'catalog-support-code'});
  const input = () => renderer.root.findByProps({testID: 'catalog-barcode-input'});
  try {
    await act(async () => {button('catalog-terminal-load').props.onPress();});
    expect(support().length).toBeGreaterThan(0);
    expect(JSON.stringify(support()[0].props.children)).toContain(code);
    await act(async () => {button('catalog-terminal-load').props.onPress();});
    expect(support()).toHaveLength(0);
    act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
    act(() => {input().props.onChangeText('000123');});
    await act(async () => {button('catalog-search-button').props.onPress();});
    expect(support()).toHaveLength(0);
    expect(JSON.stringify(renderer.toJSON())).not.toContain('RAW_SECRET');
    await act(async () => {button('catalog-search-button').props.onPress();});
    expect(JSON.stringify(support()[0].props.children)).toContain(code);
    act(() => {input().props.onChangeText('000124');});
    expect(support()).toHaveLength(0);
    await act(async () => {button('catalog-search-button').props.onPress();});
    expect(support()).toHaveLength(0);
    expect(eligibleTerminals).toHaveBeenCalledTimes(2);
    expect(lookupCatalog).toHaveBeenCalledTimes(3);
    expect(onAdd).not.toHaveBeenCalled();
  } finally {act(() => renderer.unmount());}
});

test('Kasa rejects a stale failed read support code after the operator changes', async () => {
  const oldCode = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const newCode = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  let rejectOld!: (error: Error) => void;
  const eligibleTerminals = jest.fn().mockResolvedValue({
    terminals: [{id: terminalId, code: 'POS-01'}],
  });
  const lookupCatalog = jest.fn()
    .mockImplementationOnce(() => new Promise((_resolve, reject) => {rejectOld = reject;}))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 503, newCode));
  jest.mocked(createPosApiClient).mockReturnValue({
    eligibleTerminals, lookupCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onAdd = jest.fn();
  const screen = (snapshot: PosSessionSnapshot) => (
    <CatalogPanel palette={getPosPalette('light')}
      baseUrl="https://pos.example.test" session={snapshot}
      selectedStore={selectedStore} lines={[]}
      onAdd={onAdd} onBatchAdd={jest.fn()}
      onQuantity={jest.fn()} onClear={jest.fn()} onReplace={jest.fn()}/>
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(screen(session));});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function')!;
  const prepare = async () => {
    await act(async () => {button('catalog-terminal-load').props.onPress();});
    act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
    act(() => {renderer.root.findByProps({testID: 'catalog-barcode-input'})
      .props.onChangeText('000123');});
  };
  try {
    await prepare();
    act(() => {button('catalog-search-button').props.onPress();});
    act(() => renderer.update(screen({...session, accessToken: 'new-token'})));
    expect(renderer.root.findAllByProps({testID: 'catalog-support-code'})).toHaveLength(0);
    await prepare();
    await act(async () => {button('catalog-search-button').props.onPress();});
    const support = () => renderer.root.findAllByProps({testID: 'catalog-support-code'});
    expect(JSON.stringify(support()[0].props.children)).toContain(newCode);
    await act(async () => {rejectOld(new PosApiFailure('HTTP_ERROR', 503, oldCode));});
    expect(JSON.stringify(support()[0].props.children)).toContain(newCode);
    expect(JSON.stringify(renderer.toJSON())).not.toContain(oldCode);
    expect(lookupCatalog).toHaveBeenCalledTimes(2);
    expect(onAdd).not.toHaveBeenCalled();
  } finally {act(() => renderer.unmount());}
});

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
