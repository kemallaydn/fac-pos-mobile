import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalUnitConversionProposalPanel from
  '../src/features/catalog/InternalUnitConversionProposalPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type InternalUnverifiedUnitConversionCandidate,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const otherStore = 'cda82713-dee4-45a5-802c-ab397a1e5fcf';
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const id = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const lowerUnitId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const upperUnitId = '0b1a58e2-af24-49ef-b802-aa35ece0301e';
const candidate: InternalUnverifiedUnitConversionCandidate = {
  id, merchantId, originStoreId: otherStore,
  lowerUnitId, upperUnitId, numerator: '1000000000000',
  denominator: '3', status: 'PROPOSED_UNVERIFIED',
};
const page = (items: readonly InternalUnverifiedUnitConversionCandidate[],
  n = 0, hasNext = false) => ({
  merchantId, storeId, page: n, limit: 20, hasNext, candidates: items,
});
function session(role: 'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR' = 'OWNER'):
    PosSessionSnapshot {
  return {
    accessToken: 'TOKEN_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [{
      id: merchantId, name: 'Market', role,
      stores: [{id: storeId, name: 'Merkez', code: '01'}],
    }]},
  };
}
function setClient(list: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalUnitConversionProposals: list,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial = session(), scheme: 'light'|'dark' = 'light') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId,
    baseUrl = 'https://pos.example.test') => (
    <InternalUnitConversionProposalPanel
      palette={getPosPalette(scheme)} baseUrl={baseUrl}
      session={s} merchantId={merchantId} storeId={store}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const nodes = (testID: string) => renderer.root.findAllByProps({testID});
  const button = (testID: string) => nodes(testID)
    .find(x => typeof x.props.onPress === 'function')!;
  const refresh = async () => {
    await act(async () => {button('internal-unit-conversions-refresh').props.onPress();});
  };
  return {
    renderer, nodes, button, refresh,
    update: (s: PosSessionSnapshot, store = storeId,
      baseUrl = 'https://pos.example.test') =>
      act(() => renderer.update(element(s, store, baseUrl))),
    close: () => act(() => renderer.unmount()),
  };
}

test.each(['light', 'dark'] as const)(
  '%s manager views only manually requested UNVERIFIED exact decimal ratio', async scheme => {
    const list = jest.fn().mockResolvedValue(page([candidate]));
    setClient(list);
    const view = render(session('MANAGER'), scheme);
    try {
      expect(list).not.toHaveBeenCalled();
      await view.refresh();
      expect(list).toHaveBeenCalledTimes(1);
      expect(list).toHaveBeenCalledWith({
        accessToken: 'TOKEN_A', merchantId, storeId, page: 0, limit: 20,
      });
      expect(view.nodes('internal-unit-conversion-item-' + id)).not.toHaveLength(0);
      const ui = JSON.stringify(view.renderer.toJSON());
      expect(ui).toContain('"children":["Önerilen tam oran: ","1000000000000"," / ","3"]');
      expect(ui).toContain(otherStore);
      expect(ui).toContain('ONAYSIZ');
      expect(ui).toContain('Satışta veya stokta uygulanmaz.');
      expect(ui).not.toMatch(/Onaylı dönüşüm|Satılabilir stok: [0-9]|Ödeme tamamlandı|Fiyat: [0-9]/);
    } finally {view.close();}
  },
);

test('owner/manager only; cashier/auditor/expired or foreign store denied', () => {
  const list = jest.fn(); setClient(list);
  const view = render();
  try {
    expect(view.nodes('internal-unit-conversions-panel')).not.toHaveLength(0);
    view.update(session('CASHIER'));
    expect(view.nodes('internal-unit-conversions-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-unit-conversions-panel')).toHaveLength(0);
    view.update(session('MANAGER'), otherStore);
    expect(view.nodes('internal-unit-conversions-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-unit-conversions-panel')).toHaveLength(0);
    expect(list).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('simultaneous repeated taps perform a single GET', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const deferred = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const list = jest.fn().mockReturnValue(deferred); setClient(list);
  const view = render();
  try {
    const press = view.button('internal-unit-conversions-refresh').props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => {resolve(page([candidate])); await deferred;});
    expect(view.nodes('internal-unit-conversion-item-' + id)).not.toHaveLength(0);
  } finally {view.close();}
});

test('feature disabled, 403 and malformed tenant clear previous history', async () => {
  const list = jest.fn().mockResolvedValueOnce(page([candidate]))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR', 404))
    .mockResolvedValueOnce(page([candidate]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockResolvedValueOnce(page([{...candidate, merchantId: storeId}]));
  setClient(list);
  const view = render();
  try {
    await view.refresh();
    expect(view.nodes('internal-unit-conversion-item-' + id)).not.toHaveLength(0);
    await view.refresh();
    expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('kapalı');
    await view.refresh();
    expect(view.nodes('internal-unit-conversion-item-' + id)).not.toHaveLength(0);
    await view.refresh();
    expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    await view.refresh();
    expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});

test('offline clears history, empty page is explicit and never silently retried', async () => {
  const list = jest.fn().mockResolvedValueOnce(page([candidate]))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce(page([]));
  setClient(list);
  const view = render();
  try {
    await view.refresh();
    await view.refresh();
    expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('manuel yenile');
    expect(list).toHaveBeenCalledTimes(2);
    await view.refresh();
    expect(view.nodes('internal-unit-conversions-empty')).not.toHaveLength(0);
    expect(list).toHaveBeenCalledTimes(3);
  } finally {view.close();}
});

test('page 2 duplicate ratio pair invalidates entire untrusted list', async () => {
  const first: InternalUnverifiedUnitConversionCandidate[] =
    Array.from({length: 20}, (_, i) => ({
      ...candidate,
      id: String(i + 1).padStart(8, '0') + '-0000-4000-8000-000000000001',
      lowerUnitId: String(i + 1).padStart(8, '0') +
        '-0000-4000-8000-000000000002',
    }));
  const second = {...candidate, id: 'd17b706f-9725-4ce6-a8a4-2549cf1200ce',
    lowerUnitId: first[0].lowerUnitId};
  const list = jest.fn().mockResolvedValueOnce(page(first, 0, true))
    .mockResolvedValueOnce(page([second], 1, false));
  setClient(list);
  const view = render();
  try {
    await view.refresh();
    expect(view.nodes('internal-unit-conversions-more')).not.toHaveLength(0);
    await act(async () => {view.button('internal-unit-conversions-more').props.onPress();});
    expect(list).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, page: 1, limit: 20,
    });
    expect(view.nodes('internal-unit-conversion-item-' + first[0].id)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
  } finally {view.close();}
});

test('malformed page metadata, noncanonical string or status fails closed', async () => {
  const list = jest.fn()
    .mockResolvedValueOnce({...page([candidate]), page: 1})
    .mockResolvedValueOnce(page([{...candidate, numerator: '001'}]))
    .mockResolvedValueOnce(page([{
      ...candidate, status: 'APPROVED' as 'PROPOSED_UNVERIFIED',
    }]));
  setClient(list);
  const view = render();
  try {
    for (let i = 0; i < 3; i++) {
      await view.refresh();
      expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
      expect(JSON.stringify(view.renderer.toJSON())).toContain('doğrulanamadı');
    }
  } finally {view.close();}
});

test('A-B-A token and origin change retire stale pending result', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const deferred = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const list = jest.fn().mockReturnValue(deferred); setClient(list);
  const original = session(), view = render(original);
  try {
    act(() => {view.button('internal-unit-conversions-refresh').props.onPress();});
    view.update({...original, accessToken: 'TOKEN_B'});
    view.update(original);
    await act(async () => {resolve(page([candidate])); await deferred;});
    expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
    expect(view.nodes('internal-unit-conversions-notice')).toHaveLength(0);
  } finally {view.close();}
});

test('store/baseURL switch and revoked mutable token invalidate callback', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const deferred = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const list = jest.fn().mockReturnValue(deferred); setClient(list);
  const live = session() as PosSessionSnapshot & {accessToken: string};
  const view = render(live);
  try {
    act(() => {view.button('internal-unit-conversions-refresh').props.onPress();});
    live.accessToken = 'REVOKED';
    view.update(live, storeId, 'https://other.example.test');
    await act(async () => {resolve(page([candidate])); await deferred;});
    expect(view.nodes('internal-unit-conversion-item-' + id)).toHaveLength(0);
  } finally {view.close();}
});

test('backgrounding and unmount prevent delayed result from rendering', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const deferred = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const list = jest.fn().mockReturnValue(deferred); setClient(list);
  const view = render();
  act(() => {view.button('internal-unit-conversions-refresh').props.onPress();});
  view.close();
  await act(async () => {resolve(page([candidate])); await deferred;});
  expect(list).toHaveBeenCalledTimes(1);
});
