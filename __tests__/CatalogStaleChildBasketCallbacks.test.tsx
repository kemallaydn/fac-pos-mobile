import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogPanel from '../src/features/catalog/CatalogPanel';
import OwnDraftHistoryPanel from '../src/features/catalog/OwnDraftHistoryPanel';
import IdentityDraftPanel from '../src/features/catalog/IdentityDraftPanel';
import BulkBarcodePanel from '../src/features/catalog/BulkBarcodePanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
jest.mock('../src/features/catalog/OwnDraftHistoryPanel', () => ({
  __esModule: true, default: () => null,
}));
jest.mock('../src/features/catalog/IdentityDraftPanel', () => ({
  __esModule: true, default: () => null,
}));
jest.mock('../src/features/catalog/BulkBarcodePanel', () => ({
  __esModule: true, default: () => null,
}));

const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const session: PosSessionSnapshot = {
  accessToken: 'FIRST_JWT', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Market', storeName: 'Merkez',
};
const item = {barcode: '8690000000012', stockCode: 'SKU-12',
  description: 'Ürün', quantity: 1};
const snapshot = {draftId: '7824fb0d-f924-491d-9c75-92c546fbb936',
  merchantId, storeId, terminalId, version: 2, status: 'UNPRICED',
  updatedAt: '2026-11-30T10:00:00Z', items: [item]};

test.each(['light', 'dark'] as const)(
  '%s: old child draft and bulk callbacks never modify a replacement basket',
  async scheme => {
    const eligibleTerminals = jest.fn().mockResolvedValue({
      terminals: [{id: terminalId, code: 'POS-A'}],
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      eligibleTerminals,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onReplace = jest.fn();
    const onBatchAdd = jest.fn();
    const props = {
      palette: getPosPalette(scheme), selectedStore,
      lines: [] as const, onAdd: jest.fn(), onBatchAdd,
      onQuantity: jest.fn(), onClear: jest.fn(), onReplace,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<CatalogPanel {...props}
      session={session} baseUrl="https://first.example.test"/>);});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    const loadTerminal = async () => {
      await act(async () => {button('catalog-terminal-load').props.onPress();});
      act(() => {button('catalog-terminal-choice-' + terminalId).props.onPress();});
    };
    try {
      await loadTerminal();
      const oldRestore = renderer.root.findByType(OwnDraftHistoryPanel).props.onRestore;
      const oldDeleted = renderer.root.findByType(OwnDraftHistoryPanel).props.onDeleted;
      const oldReplace = renderer.root.findByType(IdentityDraftPanel).props.onReplace;
      const oldBatch = renderer.root.findByType(BulkBarcodePanel).props.onBatchAdd;
      act(() => {renderer.update(<CatalogPanel {...props}
        session={{...session, accessToken: 'SECOND_JWT'}}
        baseUrl="https://next.example.test"/>);});
      act(() => {
        oldRestore(snapshot);
        oldDeleted(snapshot.draftId);
        oldReplace([item]);
        oldBatch([item]);
      });
      expect(onReplace).not.toHaveBeenCalled();
      expect(onBatchAdd).not.toHaveBeenCalled();
      await loadTerminal();
      act(() => {
        oldRestore(snapshot);
        oldReplace([item]);
        oldBatch([item]);
      });
      expect(onReplace).not.toHaveBeenCalled();
      expect(onBatchAdd).not.toHaveBeenCalled();
      const currentHistory = renderer.root.findByType(OwnDraftHistoryPanel);
      const currentDraft = renderer.root.findByType(IdentityDraftPanel);
      const currentBulk = renderer.root.findByType(BulkBarcodePanel);
      act(() => {currentHistory.props.onRestore(snapshot);});
      expect(onReplace).toHaveBeenCalledWith([item]);
      act(() => {
        currentDraft.props.onReplace([item]);
        currentBulk.props.onBatchAdd([item]);
      });
      expect(onReplace).toHaveBeenCalledTimes(2);
      expect(onBatchAdd).toHaveBeenCalledTimes(1);
    } finally {act(() => renderer.unmount());}
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
