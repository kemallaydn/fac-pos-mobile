import React from 'react';
import {AppState, NativeModules, Platform} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCatalogListPanel from '../src/features/catalog/InternalCatalogListPanel';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import {getPosPalette} from '../src/design-system/posTheme';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const uid = (n: number) => '47b92363-b8a2-4cc3-8dc1-a27782a282' + String(n).padStart(2, '0');
const [actorId, merchantId, storeId] = [1, 2, 3].map(uid);
const baseUrl = 'https://pos.example.test';
const owner: PosSessionSnapshot = {
  accessToken: 'MEMORY_TOKEN', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: actorId, displayName: 'Owner'},
  context: {userId: actorId, merchants: [{id: merchantId, name: 'Market', role: 'OWNER',
    stores: [{id: storeId, code: 'S', name: 'Store'}]}]},
};
const manager: PosSessionSnapshot = {...owner, context: {...owner.context,
  merchants: [{...owner.context.merchants[0], role: 'MANAGER'}]}};
const originalNative = NativeModules.FacCategoryReviewJournal;
const originalOS = Object.getOwnPropertyDescriptor(Platform, 'OS')!;
const originalDebug = __DEV__;
const originalState = AppState.currentState;
let trees: ReactTestRenderer.ReactTestRenderer[] = [];
beforeEach(() => {
  jest.clearAllMocks();
  trees = [];
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});
  Reflect.set(globalThis, '__DEV__', true);
  AppState.currentState = 'active';
});
afterEach(() => {
  act(() => {for (const tree of trees) tree.unmount();});
  Object.defineProperty(Platform, 'OS', originalOS);
  Reflect.set(globalThis, '__DEV__', originalDebug);
  NativeModules.FacCategoryReviewJournal = originalNative;
  AppState.currentState = originalState;
});
function setup() {
  const native = {submissionEnabled: true, pending: jest.fn().mockResolvedValue(null),
    prepare: jest.fn(), observe: jest.fn()};
  const client = {context: jest.fn().mockResolvedValue(owner.context),
    getInternalCategoryReviewReadiness: jest.fn(), submitInternalCategoryOwnerReview: jest.fn(),
    getOwnInternalCategoryReviewReceipt: jest.fn()};
  NativeModules.FacCategoryReviewJournal = native;
  jest.mocked(createPosApiClient).mockReturnValue(client as unknown as ReturnType<typeof createPosApiClient>);
  return {native, client};
}
function mount(snapshot = owner, theme: 'light' | 'dark' = 'light') {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  const element = (session: PosSessionSnapshot, store = storeId) => <InternalCatalogListPanel
    palette={getPosPalette(theme)} baseUrl={baseUrl} session={session}
    merchantId={merchantId} storeId={store}/>;
  act(() => {tree = ReactTestRenderer.create(element(snapshot));});
  trees.push(tree);
  const nodes = (id: string) => tree.root.findAllByProps({testID: 'category-review-operator-' + id});
  return {nodes, button: (id: string) => nodes(id).find(n => typeof n.props.onPress === 'function')!,
    update: (session: PosSessionSnapshot, store = storeId) => act(() => tree.update(element(session, store)))};
}
test.each(['missing', 'disabled', 'release', 'ios', 'manager', 'foreign store'] as const)(
  'catalog composition stays read-only for %s', mode => {
    const {native, client} = setup();
    if (mode === 'missing') NativeModules.FacCategoryReviewJournal = undefined;
    if (mode === 'disabled') native.submissionEnabled = false;
    if (mode === 'release') Reflect.set(globalThis, '__DEV__', false);
    if (mode === 'ios') Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
    const view = mount(mode === 'manager' ? manager : owner);
    if (mode === 'foreign store') view.update(owner, uid(9));
    expect(view.nodes('panel')).toHaveLength(0);
    expect(createPosApiClient).not.toHaveBeenCalled();
    expect(native.pending).not.toHaveBeenCalled();
    expect(native.prepare).not.toHaveBeenCalled();
    expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  },
);
test.each(['light', 'dark'] as const)('owner explicitly recovers through real adapter in %s', async theme => {
  const {native, client} = setup();
  const view = mount(owner, theme);
  expect(view.nodes('panel').length).toBeGreaterThan(0);
  expect(view.nodes('preview')).toHaveLength(0);
  expect(createPosApiClient).not.toHaveBeenCalled();
  expect(native.pending).not.toHaveBeenCalled();
  await act(async () => {view.button('recover').props.onPress();});
  expect(native.pending).toHaveBeenCalledWith(baseUrl, actorId, merchantId, storeId);
  expect(view.nodes('empty').length).toBeGreaterThan(0);
  expect(client.getOwnInternalCategoryReviewReceipt).not.toHaveBeenCalled();
  expect(client.getInternalCategoryReviewReadiness).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  expect(native.prepare).not.toHaveBeenCalled();
});
test('role loss and runtime replacement revoke old rendered recovery action', async () => {
  const {native, client} = setup();
  const view = mount();
  const old = view.button('recover').props.onPress;
  view.update(manager);
  await act(async () => {old();});
  view.update(owner);
  const next = view.button('recover').props.onPress;
  const replacement = {...native, pending: jest.fn().mockResolvedValue(null)};
  NativeModules.FacCategoryReviewJournal = replacement;
  view.update(owner);
  await act(async () => {next();});
  expect(native.pending).not.toHaveBeenCalled();
  expect(replacement.pending).not.toHaveBeenCalled();
  await act(async () => {view.button('recover').props.onPress();});
  expect(replacement.pending).toHaveBeenCalledTimes(1);
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});
