import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCategoryProposalCreatePanel from '../src/features/catalog/InternalCategoryProposalCreatePanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedCategory,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const categoryId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const receipt: InternalUnverifiedCategory = {
  id: categoryId, merchantId, originStoreId: storeId,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED',
};
function session(role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR' = 'OWNER'): PosSessionSnapshot {
  return {
    accessToken: 'TOKEN_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [{
      id: merchantId, name: 'Market', role,
      stores: [{id: storeId, name: 'Merkez', code: '01'}],
    }]},
  };
}
function client(proposeInternalCategory: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    proposeInternalCategory,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial = session()) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId) => (
    <InternalCategoryProposalCreatePanel palette={getPosPalette('light')}
      baseUrl="https://pos.example.test" session={s}
      merchantId={merchantId} storeId={store}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const find = (id: string) => renderer.root.findAllByProps({testID: id});
  const button = (id: string) => find(id)
    .find(x => typeof x.props.onPress === 'function')!;
  const edit = (id: string, val: string) => act(() => {
    renderer.root.findByProps({testID: id}).props.onChangeText(val);
  });
  return {renderer, find, button, edit,
    update: (s: PosSessionSnapshot, store = storeId) =>
      act(() => renderer.update(element(s, store))),
    close: () => act(() => renderer.unmount())};
}
function fill(view: ReturnType<typeof render>) {
  view.edit('internal-category-create-code', 'FOOD');
  view.edit('internal-category-create-name', 'Gıda');
}
test('OWNER explicitly submits one unapproved proposal, never a cashier category', async () => {
  const submit = jest.fn().mockResolvedValue(receipt);
  client(submit);
  const view = render();
  try {
    expect(submit).not.toHaveBeenCalled();
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
    fill(view);
    expect(view.button('internal-category-create-submit').props.disabled).toBe(false);
    const press = view.button('internal-category-create-submit').props.onPress as () => void;
    await act(async () => {press();});
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId,
      code: 'FOOD', displayName: 'Gıda',
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('ONAYSIZ');
    expect(JSON.stringify(view.renderer.toJSON())).toContain('manuel yenile');
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
    act(() => {press(); press();});
    expect(submit).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('MANAGER can submit; cashier, auditor, expired token and foreign store cannot', () => {
  const submit = jest.fn(); client(submit);
  const view = render(session('MANAGER'));
  try {
    expect(view.find('internal-category-create-panel').length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.find('internal-category-create-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.find('internal-category-create-panel')).toHaveLength(0);
    view.update(session('MANAGER'), 'cda82713-dee4-45a5-802c-ab397a1e5fcf');
    expect(view.find('internal-category-create-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.find('internal-category-create-panel')).toHaveLength(0);
    expect(submit).not.toHaveBeenCalled();
  } finally {view.close();}
});

test.each([
  ['food', 'Gıda'], ['FOOD 2', 'Gıda'], ['FOOD', '   '],
  ['FOOD', ' Gıda'], ['FOOD', 'Gıda '], ['FOOD', 'Gıda\nTuz'],
  ['FOOD', 'Gı\ud800da'], ['FOOD', 'Gı\udc00da'], ['FOOD', 'Gı\u009fda'],
])('invalid form never POSTs: %p / %p', (code, name) => {
  const submit = jest.fn(); client(submit);
  const view = render();
  try {
    view.edit('internal-category-create-code', code);
    view.edit('internal-category-create-name', name);
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
    expect(submit).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('duplicate press during pending request and afterward never writes twice', async () => {
  let finish!: (v: InternalUnverifiedCategory) => void;
  const pending = new Promise<InternalUnverifiedCategory>(r => {finish = r;});
  const submit = jest.fn().mockReturnValue(pending); client(submit);
  const view = render();
  try {
    fill(view);
    const press = view.button('internal-category-create-submit').props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(submit).toHaveBeenCalledTimes(1);
    await act(async () => {finish(receipt); await pending;});
    act(() => {press();});
    expect(submit).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('an old session A-B-A result never appears under the new scope', async () => {
  let finish!: (v: InternalUnverifiedCategory) => void;
  const pending = new Promise<InternalUnverifiedCategory>(r => {finish = r;});
  const submit = jest.fn().mockReturnValue(pending); client(submit);
  const initial = session(), view = render(initial);
  try {
    fill(view);
    act(() => {view.button('internal-category-create-submit').props.onPress();});
    view.update({...initial, accessToken: 'TOKEN_B'});
    view.update(initial);
    await act(async () => {finish(receipt); await pending;});
    expect(JSON.stringify(view.renderer.toJSON())).not.toContain('kaydedildi.');
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
  } finally {view.close();}
});

test('an ambiguous network outcome disables second POST until fresh confirmation', async () => {
  const submit = jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT'));
  client(submit);
  const view = render();
  try {
    fill(view);
    const press = view.button('internal-category-create-submit').props.onPress as () => void;
    await act(async () => {press();});
    expect(submit).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
    act(() => {press();});
    expect(submit).toHaveBeenCalledTimes(1);
    view.edit('internal-category-create-code', 'OTHER');
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
  } finally {view.close();}
});

test('forged approved response never makes category approved or replays POST', async () => {
  const submit = jest.fn().mockResolvedValue({...receipt, status: 'APPROVED'});
  client(submit);
  const view = render();
  try {
    fill(view);
    await act(async () => {view.button('internal-category-create-submit').props.onPress();});
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
    expect(view.button('internal-category-create-submit').props.disabled).toBe(true);
    expect(submit).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('valid supplementary category label remains literal on submit', async () => {
  const displayName = 'İçecek 🍎';
  const submit = jest.fn().mockResolvedValue({...receipt, displayName});
  client(submit);
  const view = render();
  try {
    view.edit('internal-category-create-code', 'FOOD');
    view.edit('internal-category-create-name', displayName);
    expect(view.button('internal-category-create-submit').props.disabled).toBe(false);
    await act(async () => {view.button('internal-category-create-submit').props.onPress();});
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({code: 'FOOD', displayName}));
  } finally {view.close();}
});
