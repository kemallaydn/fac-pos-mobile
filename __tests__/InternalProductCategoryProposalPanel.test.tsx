import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalProductCategoryProposalPanel from '../src/features/catalog/InternalProductCategoryProposalPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedCategory,
  type InternalProductCategoryProposalReceipt,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

// React Native's Jest AppState does not start in the foreground by default.
const initialAppState = AppState.currentState;
beforeEach(() => {AppState.currentState = 'active';});
afterEach(() => {AppState.currentState = initialAppState;});

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const productId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const categoryId = '1965a3c3-976b-4bb8-9393-55a277945841';
const category: InternalUnverifiedCategory = {
  id: categoryId, merchantId, originStoreId: storeId,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED',
};
const receipt: InternalProductCategoryProposalReceipt = {
  id: '78311567-b114-4bcf-a59a-bc13f2ec6d2a',
  merchantId, originStoreId: storeId, productId, categoryId,
  status: 'PROPOSED_UNVERIFIED',
};
function list(categories: readonly InternalUnverifiedCategory[] = [category]) {
  return {merchantId, storeId, page: 0, limit: 20,
    hasNext: false, categories};
}
function session(role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR' = 'OWNER'):
    PosSessionSnapshot {
  return {
    accessToken: 'TOKEN_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [{id: merchantId, name: 'Market', role,
      stores: [{id: storeId, name: 'Merkez', code: '01'}]}]},
  };
}
function client(read = jest.fn().mockResolvedValue(list()),
    write = jest.fn().mockResolvedValue(receipt),
    history = jest.fn().mockResolvedValue({
      merchantId, storeId, productId, page: 0, limit: 20,
      hasNext: false, assignments: [],
    })) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalCategoryProposals: read, proposeInternalProductCategory: write,
    listInternalProductCategoryProposalHistory: history,
  } as unknown as ReturnType<typeof createPosApiClient>);
  return {read, write, history};
}
function render(initial: PosSessionSnapshot = session()) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const onCancel = jest.fn();
  const element = (s: PosSessionSnapshot, store = storeId,
      product = productId) => (
    <InternalProductCategoryProposalPanel
      palette={getPosPalette('light')}
      baseUrl="https://pos.example.test" session={s}
      merchantId={merchantId} storeId={store}
      productId={product} onCancel={onCancel}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const nodes = (id: string) => renderer.root.findAllByProps({testID: id});
  const button = (id: string) => nodes(id)
    .find(x => typeof x.props.onPress === 'function')!;
  return {renderer, onCancel, nodes, button,
    update: (s: PosSessionSnapshot, store = storeId, product = productId) =>
      act(() => renderer.update(element(s, store, product))),
    close: () => act(() => renderer.unmount())};
}

test('OWNER must manually read and explicitly propose UNVERIFIED category link', async () => {
  const {read, write} = client();
  const view = render();
  try {
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, page: 0, limit: 20,
    });
    const id = 'internal-product-category-propose-' + categoryId;
    expect(view.nodes(id).length).toBeGreaterThan(0);
    await act(async () => {view.button(id).props.onPress();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, productId, categoryId,
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('ONAYSIZ');
    expect(JSON.stringify(view.renderer.toJSON())).toContain('Satışta kullanılmaz');
    expect(view.button(id).props.disabled).toBe(true);
    expect(view.button('internal-product-category-load').props.disabled).toBe(true);
  } finally {view.close();}
});

test('MANAGER can preview; other roles, foreign stores and expired sessions cannot', () => {
  const {read, write} = client();
  const view = render(session('MANAGER'));
  try {
    expect(view.nodes('internal-product-category-panel').length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.nodes('internal-product-category-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-product-category-panel')).toHaveLength(0);
    view.update(session('MANAGER'), '5642e806-7713-4f49-ad84-1d0fe41a73b5');
    expect(view.nodes('internal-product-category-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-product-category-panel')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('rapid duplicate reads cannot fire concurrent requests', async () => {
  let finish!: (v: ReturnType<typeof list>) => void;
  const pending = new Promise<ReturnType<typeof list>>(r => {finish = r;});
  const {read, write} = client(jest.fn().mockReturnValue(pending));
  const view = render();
  try {
    const press = view.button('internal-product-category-load').props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(read).toHaveBeenCalledTimes(1);
    expect(write).not.toHaveBeenCalled();
    await act(async () => {finish(list()); await pending;});
    expect(view.nodes('internal-product-category-propose-' + categoryId).length)
      .toBeGreaterThan(0);
  } finally {view.close();}
});

test('rapid duplicate writes and retained callback never submit twice', async () => {
  let finish!: (v: InternalProductCategoryProposalReceipt) => void;
  const pending = new Promise<InternalProductCategoryProposalReceipt>(
    r => {finish = r;});
  const {write} = client(undefined, jest.fn().mockReturnValue(pending));
  const view = render();
  try {
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    const press = view.button('internal-product-category-propose-' + categoryId)
      .props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(write).toHaveBeenCalledTimes(1);
    await act(async () => {finish(receipt); await pending;});
    act(() => {press();});
    expect(write).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('stale A-B-A response cannot reappear or submit under the old session', async () => {
  let finish!: (v: ReturnType<typeof list>) => void;
  const pending = new Promise<ReturnType<typeof list>>(r => {finish = r;});
  const {write} = client(jest.fn().mockReturnValue(pending));
  const initial = session(), view = render(initial);
  try {
    act(() => {view.button('internal-product-category-load').props.onPress();});
    view.update({...initial, accessToken: 'TOKEN_B'});
    view.update(initial);
    await act(async () => {finish(list()); await pending;});
    expect(view.nodes('internal-product-category-propose-' + categoryId))
      .toHaveLength(0);
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('403 or cross-merchant proposals never become assignable', async () => {
  const {write} = client(jest.fn()
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockResolvedValueOnce(list([{...category, merchantId: storeId}])));
  const view = render();
  try {
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    expect(view.nodes('internal-product-category-propose-' + categoryId))
      .toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    expect(view.nodes('internal-product-category-propose-' + categoryId))
      .toHaveLength(0);
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('timed-out POST stays locked, old write callbacks cannot repeat it', async () => {
  const {write} = client(undefined,
    jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT')));
  const view = render();
  try {
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    const press = view.button('internal-product-category-propose-' + categoryId)
      .props.onPress as () => void;
    await act(async () => {press();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(view.button('internal-product-category-propose-' + categoryId)
      .props.disabled).toBe(true);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
    act(() => {press();});
    expect(write).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('confirmed duplicate 409 prohibits re-submit and requires server review', async () => {
  const {write} = client(undefined,
    jest.fn().mockRejectedValue(new PosApiFailure('HTTP_ERROR', 409)));
  const view = render();
  try {
    await act(async () => {view.button('internal-product-category-load').props.onPress();});
    await act(async () => {
      view.button('internal-product-category-propose-' + categoryId).props.onPress();
    });
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('zaten önerilmiş');
    expect(view.button('internal-product-category-propose-' + categoryId)
      .props.disabled).toBe(true);
  } finally {view.close();}
});

test('admin product proposal panel mounts history but never auto-fetches it', async () => {
  const {read, write, history} = client();
  const view = render(session('MANAGER'));
  try {
    expect(view.nodes('internal-product-category-history').length).toBeGreaterThan(0);
    expect(history).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-product-category-history-refresh').props.onPress();
    });
    expect(history).toHaveBeenCalledTimes(1);
    expect(history).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, productId, page: 0, limit: 20,
    });
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(view.nodes('internal-product-category-history-empty').length)
      .toBeGreaterThan(0);
  } finally {view.close();}
});
