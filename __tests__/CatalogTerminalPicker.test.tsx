import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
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
