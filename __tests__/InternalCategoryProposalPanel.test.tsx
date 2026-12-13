import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCategoryProposalPanel from '../src/features/catalog/InternalCategoryProposalPanel';
import InternalCategoryProposalProductPanel from '../src/features/catalog/InternalCategoryProposalProductPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedCategory,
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
const categoryId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const category: InternalUnverifiedCategory = {
  id: categoryId, merchantId, originStoreId: storeId,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED',
};
const page = (items: readonly InternalUnverifiedCategory[], n = 0, hasNext = false) => ({
  merchantId, storeId, page: n, limit: 20, hasNext, categories: items,
});
function session(role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR' = 'OWNER'): PosSessionSnapshot {
  return {
    accessToken: 'MEMORY_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [{
      id: merchantId, name: 'Market', role,
      stores: [{id: storeId, name: 'Merkez', code: '01'}],
    }]},
  };
}
function setClient(listInternalCategoryProposals: jest.Mock,
    listInternalCategoryProposalProducts = jest.fn().mockResolvedValue({
      merchantId, storeId, categoryId, status: 'PROPOSED_UNVERIFIED',
      page: 0, limit: 20, hasNext: false, products: [],
    }),
    listInternalCategoryOwnerReviews = jest.fn().mockResolvedValue({
      merchantId, storeId, categoryId, categoryStatus: 'PROPOSED_UNVERIFIED',
      page: 0, limit: 20, hasNext: false, reviews: [],
    })) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalCategoryProposals, listInternalCategoryProposalProducts,
    listInternalCategoryOwnerReviews,
  } as unknown as ReturnType<typeof createPosApiClient>);
  return listInternalCategoryProposalProducts;
}
function render(initial: PosSessionSnapshot = session(), scheme: 'light' | 'dark' = 'light') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId) => (
    <InternalCategoryProposalPanel palette={getPosPalette(scheme)}
      baseUrl="https://pos.example.test" session={s}
      merchantId={merchantId} storeId={store}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(x => typeof x.props.onPress === 'function')!;
  const rows = () => renderer.root.findAllByProps({
    testID: 'internal-category-proposal-item-' + categoryId,
  });
  return {renderer, button, rows,
    update: (s: PosSessionSnapshot, store = storeId) =>
      act(() => renderer.update(element(s, store))),
    close: () => act(() => renderer.unmount())};
}

test('OWNER manually sees unverified categories only, no automatic network call', async () => {
  const list = jest.fn().mockResolvedValue(page([category]));
  setClient(list);
  const view = render();
  try {
    expect(list).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, page: 0, limit: 20,
    });
    expect(view.rows().length).toBeGreaterThan(0);
    const text = JSON.stringify(view.renderer.toJSON());
    expect(text).toContain('ONAYSIZ');
    expect(text).toContain('FOOD');
    expect(text).not.toMatch(/Ödeme onaylandı|Fiyat: [0-9]|Stok: [0-9]/);
  } finally {view.close();}
});

test('MANAGER permitted; cashier, auditor, other stores and expired bearer cannot read', () => {
  const list = jest.fn(); setClient(list);
  const view = render(session('MANAGER'));
  try {
    expect(view.renderer.root.findAllByProps({testID: 'internal-category-proposal-panel'})
      .length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.renderer.root.findAllByProps({testID: 'internal-category-proposal-panel'}))
      .toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.renderer.root.findAllByProps({testID: 'internal-category-proposal-panel'}))
      .toHaveLength(0);
    view.update(session('MANAGER'), 'cda82713-dee4-45a5-802c-ab397a1e5fcf');
    expect(view.renderer.root.findAllByProps({testID: 'internal-category-proposal-panel'}))
      .toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.renderer.root.findAllByProps({testID: 'internal-category-proposal-panel'}))
      .toHaveLength(0);
    expect(list).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('in-flight duplicates do not trigger another network call', async () => {
  let complete!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {complete = r;});
  const list = jest.fn().mockReturnValue(pending); setClient(list);
  const view = render();
  try {
    const press = view.button('internal-category-proposal-refresh').props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => {complete(page([category])); await pending;});
    expect(view.rows().length).toBeGreaterThan(0);
  } finally {view.close();}
});

test('scope A→B→A cannot restore a response from a previous bearer', async () => {
  let complete!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {complete = r;});
  const list = jest.fn().mockReturnValue(pending); setClient(list);
  const initial = session();
  const view = render(initial);
  try {
    act(() => {view.button('internal-category-proposal-refresh').props.onPress();});
    view.update({...initial, accessToken: 'MEMORY_B'});
    view.update(initial);
    await act(async () => {complete(page([category])); await pending;});
    expect(view.rows()).toHaveLength(0);
    expect(view.renderer.root.findAllByProps({testID: 'internal-category-proposal-empty'}))
      .toHaveLength(0);
  } finally {view.close();}
});

test('in-place bearer change blocks pending category results', async () => {
  let complete!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {complete = r;});
  const list = jest.fn().mockReturnValue(pending); setClient(list);
  const live = session() as PosSessionSnapshot & {accessToken: string};
  const view = render(live);
  try {
    act(() => {view.button('internal-category-proposal-refresh').props.onPress();});
    live.accessToken = 'REVOKED';
    await act(async () => {complete(page([category])); await pending;});
    expect(view.rows()).toHaveLength(0);
  } finally {view.close();}
});

test('pagination appends nonduplicate proposals and clears all on duplication', async () => {
  const first: InternalUnverifiedCategory[] = Array.from({length: 20}, (_, i) => ({
    id: String(i + 1).padStart(8, '0') + '-0000-4000-8000-000000000001',
    merchantId, originStoreId: storeId,
    code: 'CAT_' + i, displayName: 'Kategori ' + i,
    status: 'PROPOSED_UNVERIFIED',
  }));
  const list = jest.fn()
    .mockResolvedValueOnce(page(first, 0, true))
    .mockResolvedValueOnce(page([category], 1, false))
    .mockResolvedValueOnce(page(first, 0, true))
    .mockResolvedValueOnce(page([first[0]], 1, false));
  setClient(list);
  const view = render();
  try {
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    await act(async () => {view.button('internal-category-proposal-more').props.onPress();});
    expect(view.rows().length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    await act(async () => {view.button('internal-category-proposal-more').props.onPress();});
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-proposal-item-' + first[0].id,
    })).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});

test('403 and 404 clear old category proposal list and do not synthesize live categories', async () => {
  const list = jest.fn().mockResolvedValueOnce(page([category]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN', 403))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 404));
  setClient(list);
  const view = render();
  try {
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(view.rows().length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(view.rows()).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(view.rows()).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('kapalı');
  } finally {view.close();}
});


test('loaded category opens manual-only unverified products panel, no automatic GET', async () => {
  const list = jest.fn().mockResolvedValue(page([category]));
  const products = jest.fn().mockResolvedValue({
    merchantId, storeId, categoryId, status: 'PROPOSED_UNVERIFIED',
    page: 0, limit: 20, hasNext: false, products: [],
  });
  setClient(list, products);
  const view = render(session('MANAGER'));
  try {
    expect(products).not.toHaveBeenCalled();
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(view.rows().length).toBeGreaterThan(0);
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-proposal-products-panel',
    })).toHaveLength(0);
    act(() => {view.button('internal-category-proposal-products-open-' + categoryId)
      .props.onPress();});
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-proposal-products-panel',
    }).length).toBeGreaterThan(0);
    expect(products).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-category-proposal-products-refresh').props.onPress();
    });
    expect(products).toHaveBeenCalledTimes(1);
    expect(products).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, categoryId, page: 0, limit: 20,
    });
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-proposal-products-empty',
    }).length).toBeGreaterThan(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('ONAYSIZ');
  } finally {view.close();}
});

test('scope revocation removes opened product preview and stale callbacks', async () => {
  const list = jest.fn().mockResolvedValue(page([category]));
  const products = setClient(list);
  const original = session(), view = render(original);
  try {
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    const oldOpen = view.button('internal-category-proposal-products-open-' + categoryId)
      .props.onPress as () => void;
    act(() => oldOpen());
    const staleRead = view.button('internal-category-proposal-products-refresh')
      .props.onPress as () => void;
    view.update({...original, accessToken: 'TOKEN_B'});
    view.update(original);
    act(() => {oldOpen(); staleRead();});
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-proposal-products-panel',
    })).toHaveLength(0);
    expect(products).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('opened manager category has manual owner-review history without auto GET', async () => {
  const list = jest.fn().mockResolvedValue(page([category]));
  const products = jest.fn(), reviews = jest.fn().mockResolvedValue({
    merchantId, storeId, categoryId, categoryStatus: 'PROPOSED_UNVERIFIED',
    page: 0, limit: 20, hasNext: false, reviews: [],
  });
  setClient(list, products, reviews);
  const view = render(session('MANAGER'));
  try {
    expect(reviews).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-category-proposal-refresh').props.onPress();
    });
    act(() => {view.button('internal-category-proposal-products-open-' + categoryId)
      .props.onPress();});
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-review-history-panel',
    }).length).toBeGreaterThan(0);
    expect(reviews).not.toHaveBeenCalled();
    await act(async () => {
      view.button('internal-category-review-history-refresh').props.onPress();
    });
    expect(reviews).toHaveBeenCalledTimes(1);
    expect(reviews).toHaveBeenCalledWith({
      accessToken: 'MEMORY_A', merchantId, storeId, categoryId, page: 0, limit: 20,
    });
    expect(products).not.toHaveBeenCalled();
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-review-history-empty',
    }).length).toBeGreaterThan(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('ONAYSIZ');
  } finally {view.close();}
});

test('old category review-history press is rejected after cashier switch', async () => {
  const list = jest.fn().mockResolvedValue(page([category]));
  const reviews = jest.fn();
  setClient(list, jest.fn(), reviews);
  const view = render(session());
  try {
    await act(async () => {
      view.button('internal-category-proposal-refresh').props.onPress();
    });
    act(() => {view.button('internal-category-proposal-products-open-' + categoryId)
      .props.onPress();});
    const stale = view.button('internal-category-review-history-refresh')
      .props.onPress as () => void;
    view.update(session('CASHIER'));
    act(() => stale());
    expect(view.renderer.root.findAllByProps({
      testID: 'internal-category-review-history-panel',
    })).toHaveLength(0);
    expect(reviews).not.toHaveBeenCalled();
  } finally {view.close();}
});

test.each(['light', 'dark'] as const)(
  '%s old page actions cannot reopen a refreshed category or reload an obsolete page', async scheme => {
    const first: InternalUnverifiedCategory[] = [
      category,
      ...Array.from({length: 19}, (_, i) => ({
        ...category,
        id: String(i + 1).padStart(8, '0') + '-0000-4000-8000-000000000001',
        code: 'CAT_' + i,
      })),
    ];
    const list = jest.fn()
      .mockResolvedValueOnce(page(first, 0, true))
      .mockResolvedValueOnce(page([category]));
    const products = setClient(list);
    const view = render(session(), scheme);
    const previews = () => view.renderer.root.findAllByProps({
      testID: 'internal-category-proposal-selected-previews',
    });
    try {
      await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
      const oldMore = view.button('internal-category-proposal-more').props.onPress as () => void;
      const oldRefresh = view.button('internal-category-proposal-refresh').props.onPress as () => void;
      const oldOpen = view.button('internal-category-proposal-products-open-' + categoryId)
        .props.onPress as () => void;
      await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
      expect(view.rows().length).toBeGreaterThan(0);
      await act(async () => {oldMore(); oldRefresh(); oldOpen();});
      expect(list).toHaveBeenCalledTimes(2);
      expect(previews()).toHaveLength(0);
      act(() => view.button('internal-category-proposal-products-open-' + categoryId)
        .props.onPress());
      expect(previews().length).toBeGreaterThan(0);
      expect(products).not.toHaveBeenCalled();
    } finally {view.close();}
  },
);

test('retained disabled refresh cannot dispatch after the request completes', async () => {
  let complete!: (v: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(resolve => {complete = resolve;});
  const list = jest.fn().mockReturnValueOnce(pending).mockResolvedValue(page([category]));
  setClient(list);
  const view = render();
  try {
    act(() => view.button('internal-category-proposal-refresh').props.onPress());
    const disabled = view.button('internal-category-proposal-refresh');
    expect(disabled.props.disabled).toBe(true);
    const stale = disabled.props.onPress as () => void;
    await act(async () => {complete(page([category])); await pending;});
    await act(async () => {stale();});
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(list).toHaveBeenCalledTimes(2);
  } finally {view.close();}
});

test.each([
  {...page([category]), merchantId: storeId},
  {...page([category]), storeId: merchantId},
  page([category], 1),
  {...page([category]), limit: 10},
  page([category], 0, true),
  page([{...category, merchantId: storeId}]),
])('rejects inconsistent category response %# without displaying old rows', async invalid => {
  const list = jest.fn().mockResolvedValueOnce(page([category])).mockResolvedValueOnce(invalid);
  setClient(list);
  const view = render();
  try {
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(view.rows().length).toBeGreaterThan(0);
    await act(async () => {view.button('internal-category-proposal-refresh').props.onPress();});
    expect(view.rows()).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});

test.each(['light','dark'] as const)(
  '%s category list filters Turkish names and ASCII codes without changing an open review', async scheme => {
    const first: InternalUnverifiedCategory[] = [
      category,
      ...Array.from({length: 19}, (_, i) => ({
        ...category,
        id: String(i + 1).padStart(8, '0') + '-0000-4000-8000-000000000001',
        code: i === 0 ? 'DRINKS' : 'CAT_' + i,
        displayName: i === 0 ? 'İçecek' : 'Kategori ' + i,
      })),
    ];
    const extra: InternalUnverifiedCategory = {
      ...category, id:'5642e806-7713-4f49-ad84-1d0fe41a73b5',
      code:'HOT_DRINKS', displayName:'Sıcak içecek',
    };
    const list = jest.fn().mockResolvedValueOnce(page(first,0,true))
      .mockResolvedValueOnce(page([extra],1,false))
      .mockResolvedValueOnce(page([category]));
    const products = setClient(list);
    const view = render(session(), scheme);
    const nodes = (id:string) => view.renderer.root.findAllByProps({testID:id});
    const field = () => view.renderer.root.findByProps({testID:'internal-category-proposal-filter'});
    const edit = (text:string) => act(() => field().props.onChangeText(text));
    const refresh = async () => {await act(async () => {
      view.button('internal-category-proposal-refresh').props.onPress();
    });};
    try {
      expect(nodes('internal-category-proposal-filter')).toHaveLength(0);
      await refresh();
      act(() => view.button('internal-category-proposal-products-open-'+categoryId).props.onPress());
      const oldOpen = view.button('internal-category-proposal-products-open-'+first[1].id).props.onPress;
      const oldEdit = field().props.onChangeText;
      expect(nodes('internal-category-proposal-selected-previews').length).toBeGreaterThan(0);
      edit('gıda');
      expect(view.rows().length).toBeGreaterThan(0);
      expect(nodes('internal-category-proposal-item-'+first[1].id)).toHaveLength(0);
      act(() => oldOpen());
      expect(view.renderer.root.findByType(InternalCategoryProposalProductPanel).props.category.id)
        .toBe(categoryId);
      expect(nodes('internal-category-proposal-hidden-selection')).toHaveLength(0);
      edit('drinks');
      expect(nodes('internal-category-proposal-item-'+first[1].id).length).toBeGreaterThan(0);
      expect(view.rows()).toHaveLength(0);
      expect(nodes('internal-category-proposal-hidden-selection').length).toBeGreaterThan(0);
      expect(nodes('internal-category-proposal-selected-previews').length).toBeGreaterThan(0);
      edit('sıcak içecek');
      expect(nodes('internal-category-proposal-no-match').length).toBeGreaterThan(0);
      expect(nodes('internal-category-proposal-empty')).toHaveLength(0);
      expect(list).toHaveBeenCalledTimes(1);
      await act(async () => {view.button('internal-category-proposal-more').props.onPress();});
      expect(field().props.value).toBe('sıcak içecek');
      expect(nodes('internal-category-proposal-item-'+extra.id).length).toBeGreaterThan(0);
      expect(JSON.stringify(view.renderer.toJSON())).toContain('1 / 21 yüklenen kategori');
      act(() => oldEdit('Elma'));
      expect(field().props.value).toBe('sıcak içecek');
      edit('bad\u0080');
      expect(nodes('internal-category-proposal-invalid-filter').length).toBeGreaterThan(0);
      expect(nodes('internal-category-proposal-item-'+extra.id)).toHaveLength(0);
      edit('');
      expect(JSON.stringify(view.renderer.toJSON())).toContain('21 / 21 yüklenen kategori');
      expect(products).not.toHaveBeenCalled();
      expect(list).toHaveBeenCalledTimes(2);
      await refresh();
      expect(field().props.value).toBe('');
      expect(nodes('internal-category-proposal-selected-previews')).toHaveLength(0);
      expect(list).toHaveBeenCalledTimes(3);
    } finally {view.close();}
  },
);

test('category filter resets on failed read and session round trip', async () => {
  const list = jest.fn().mockResolvedValueOnce(page([category]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockResolvedValueOnce(page([category]));
  setClient(list);
  const initial=session(),view=render(initial);
  const nodes=(id:string)=>view.renderer.root.findAllByProps({testID:id});
  const field=()=>view.renderer.root.findByProps({testID:'internal-category-proposal-filter'});
  const refresh=async()=>{await act(async()=>{view.button('internal-category-proposal-refresh').props.onPress();});};
  try {
    await refresh();
    const oldEdit=field().props.onChangeText;
    act(()=>oldEdit('gıda'));
    await refresh();
    expect(nodes('internal-category-proposal-filter')).toHaveLength(0);
    expect(nodes('internal-category-proposal-notice').length).toBeGreaterThan(0);
    await refresh();
    expect(field().props.value).toBe('');
    act(()=>oldEdit('gıda'));
    expect(field().props.value).toBe('');
    const retained=field().props.onChangeText;
    view.update({...initial,accessToken:'MEMORY_B'});
    view.update(initial);
    act(()=>retained('gıda'));
    expect(nodes('internal-category-proposal-filter')).toHaveLength(0);
    expect(list).toHaveBeenCalledTimes(3);
  } finally {view.close();}
});
