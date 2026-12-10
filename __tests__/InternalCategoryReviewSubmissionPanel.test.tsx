import React from 'react';
import {AppState, Platform, type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCategoryReviewSubmissionPanel, {type CategoryReviewOperatorRuntime}
  from '../src/features/catalog/InternalCategoryReviewSubmissionPanel';
import InternalCategoryProposalPanel from '../src/features/catalog/InternalCategoryProposalPanel';
import {createPosApiClient, PosApiFailure, type InternalCategoryReviewEvidence,
  type InternalUnverifiedCategory} from '../src/infrastructure/http/PosApiClient';
import type {PendingCategoryReview} from '../src/features/catalog/createCategoryReviewSubmission';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import {getPosPalette} from '../src/design-system/posTheme';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'), createPosApiClient: jest.fn(),
}));
const uid = (n: number) => '47b92363-b8a2-4cc3-8dc1-a27782a282' + String(n).padStart(2, '0');
const actorId = uid(1), merchantId = uid(2), storeId = uid(3), categoryId = uid(4),
  requestId = uid(5), otherCategoryId = uid(6);
const origin = 'https://pos.example.test';
const category: InternalUnverifiedCategory = {id: categoryId, merchantId, originStoreId: storeId,
  code: 'FOOD', displayName: 'Gıda', status: 'PROPOSED_UNVERIFIED'};
const otherCategory = {...category, id: otherCategoryId, code: 'DRINK', displayName: 'İçecek'};
const session: PosSessionSnapshot = {accessToken: 'MEMORY_TOKEN',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z', user: {id: actorId, displayName: 'Owner'},
  context: {userId: actorId, merchants: [{id: merchantId, name: 'Market', role: 'OWNER',
    stores: [{id: storeId, name: 'Merkez', code: '01'}]}]}};
const pending: PendingCategoryReview = {categoryId, requestId, expectedVersion: '0', decision: 'NEEDS_REVISION'};
const review: InternalCategoryReviewEvidence = {requestId, merchantId, storeId, categoryId,
  version: '1', decision: 'NEEDS_REVISION', status: 'REVIEW_ONLY_UNVERIFIED', recordedAt: '2026-12-11T00:00:00Z'};
const readiness = {merchantId, storeId, categoryId, expectedVersion: '0', status: 'REVIEW_ONLY_UNVERIFIED'};
const page = {merchantId, storeId, categoryId, categoryStatus: 'PROPOSED_UNVERIFIED',
  page: 0, limit: 1, hasNext: false, reviews: []};
const originalState = AppState.currentState;
const originalOS = Object.getOwnPropertyDescriptor(Platform, 'OS')!;
const originalDebug = __DEV__;
let listeners: Array<(state: AppStateStatus) => void> = [];
let renderers: ReactTestRenderer.ReactTestRenderer[] = [];
beforeEach(() => {
  jest.clearAllMocks(); listeners = []; renderers = [];
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});
  Reflect.set(globalThis, '__DEV__', true);
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return {remove: () => {listeners = listeners.filter(row => row !== listener);}};
  });
});
afterEach(() => {
  act(() => {for (const tree of renderers) tree.unmount();});
  jest.restoreAllMocks();
  AppState.currentState = originalState;
  Object.defineProperty(Platform, 'OS', originalOS);
  Reflect.set(globalThis, '__DEV__', originalDebug);
});
function appState(state: AppStateStatus) {
  AppState.currentState = state;
  for (const listener of [...listeners]) listener(state);
}
function setup(stored: PendingCategoryReview | null = null) {
  const client = {
    context: jest.fn().mockResolvedValue(session.context),
    listInternalCategoryOwnerReviews: jest.fn().mockResolvedValue(page),
    getInternalCategoryReviewReadiness: jest.fn().mockResolvedValue(readiness),
    submitInternalCategoryOwnerReview: jest.fn().mockResolvedValue({review, replayed: false}),
    getOwnInternalCategoryReviewReceipt: jest.fn().mockResolvedValue(review),
  };
  const journal = {
    pending: jest.fn().mockImplementation(async () => stored),
    prepare: jest.fn().mockImplementation(async () => {stored = pending; return stored;}),
    observe: jest.fn().mockImplementation(async () => {stored = null;}),
  };
  const runtime = {available: jest.fn().mockReturnValue(true), journal,
    readReadiness: jest.fn().mockResolvedValue(readiness)};
  jest.mocked(createPosApiClient).mockReturnValue(client as unknown as ReturnType<typeof createPosApiClient>);
  return {client, journal, runtime};
}
function mount(runtime: CategoryReviewOperatorRuntime, initialCategory: InternalUnverifiedCategory | null = category,
    initialSession = session, theme: 'light' | 'dark' = 'light') {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  const element = (selected: InternalUnverifiedCategory | null, snapshot: PosSessionSnapshot, baseUrl: string) =>
    <InternalCategoryReviewSubmissionPanel palette={getPosPalette(theme)}
      runtime={runtime} baseUrl={baseUrl} session={snapshot} merchantId={merchantId}
      storeId={storeId} category={selected}/>;
  act(() => {tree = ReactTestRenderer.create(element(initialCategory, initialSession, origin));});
  renderers.push(tree);
  const nodes = (id: string) => tree.root.findAllByProps({testID: 'category-review-operator-' + id});
  const button = (id: string) => nodes(id).find(node => typeof node.props.onPress === 'function')!;
  const press = async (id: string) => {await act(async () => {button(id).props.onPress();});};
  return {tree, nodes, button, press,
    update: (selected: InternalUnverifiedCategory | null = initialCategory, snapshot = initialSession, baseUrl = origin) =>
      act(() => tree.update(element(selected, snapshot, baseUrl)))};
}
async function confirm(view: ReturnType<typeof mount>) {
  await view.press('preview');
  await view.press('revision');
  await view.press('confirm');
}

test.each(['light', 'dark'] as const)('explicit confirmation and separate recovery in %s theme', async theme => {
  const {client, runtime, journal} = setup();
  const view = mount(runtime, category, session, theme);
  expect(runtime.readReadiness).not.toHaveBeenCalled();
  expect(journal.pending).not.toHaveBeenCalled();
  await view.press('preview');
  expect(runtime.readReadiness).toHaveBeenCalledWith({
    baseUrl: origin, accessToken: session.accessToken, merchantId, storeId, categoryId,
  });
  expect(view.nodes('version').length).toBeGreaterThan(0);
  await view.press('send'); // disabled callback cannot submit
  await view.press('revision');
  await view.press('send');
  expect(journal.prepare).not.toHaveBeenCalled();
  await view.press('confirm');
  const send = view.button('send').props.onPress;
  await act(async () => {send(); send();});
  expect(journal.prepare).toHaveBeenCalledTimes(1);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
  expect(journal.observe).not.toHaveBeenCalled();
  expect(view.nodes('blocked').length).toBeGreaterThan(0);
  expect(view.nodes('sent').length).toBeGreaterThan(0);
  expect(view.nodes('send')).toHaveLength(0);
  await view.press('recover');
  expect(client.getOwnInternalCategoryReviewReceipt).toHaveBeenCalledTimes(1);
  expect(journal.observe).toHaveBeenCalledTimes(1);
  expect(view.nodes('observed').length).toBeGreaterThan(0);
  expect(view.nodes('blocked')).toHaveLength(0);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
});

test('old callbacks and previously confirmed decision cannot replace a new choice', async () => {
  const {runtime, journal, client} = setup();
  const view = mount(runtime);
  await confirm(view);
  const oldSend = view.button('send').props.onPress;
  const oldConfirm = view.button('confirm').props.onPress;
  await view.press('verification');
  await act(async () => {oldConfirm(); oldSend();});
  expect(view.button('send').props.disabled).toBe(true);
  expect(journal.prepare).not.toHaveBeenCalled();
  await view.press('cancel');
  await act(async () => {oldSend();});
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  expect(view.nodes('version')).toHaveLength(0);
});

test('category or bearer A-B-A change discards previously confirmed action', async () => {
  const {runtime, journal, client} = setup();
  const view = mount(runtime);
  await confirm(view);
  const oldSend = view.button('send').props.onPress;
  view.update(otherCategory); view.update(category);
  await act(async () => {oldSend();});
  await confirm(view);
  const prior = view.button('send').props.onPress;
  view.update(category, {...session, accessToken: 'MEMORY_OTHER'}); view.update(category, session);
  await act(async () => {prior();});
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  expect(view.nodes('version')).toHaveLength(0);
});

test.each([null, {...readiness, storeId: uid(7)}, {...readiness, categoryId: otherCategoryId},
  {...readiness, expectedVersion: '00'}, {...readiness, expectedVersion: '1000000000000'},
  {...readiness, status: 'APPROVED'}, {...readiness, eligible: true}])(
  'malformed preflight never displays confirmation %#', async value => {
    const {runtime, journal, client} = setup();
    runtime.readReadiness.mockResolvedValueOnce(value);
    const view = mount(runtime);
    await view.press('preview');
    expect(view.nodes('version')).toHaveLength(0);
    expect(view.nodes('send')).toHaveLength(0);
    expect(view.nodes('error').length).toBeGreaterThan(0);
    expect(journal.prepare).not.toHaveBeenCalled();
    expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  },
);

test('self-review denial cannot prepare a local intent', async () => {
  const {runtime, journal, client} = setup();
  runtime.readReadiness.mockRejectedValueOnce(new PosApiFailure('FORBIDDEN', 403));
  const view = mount(runtime);
  await view.press('preview');
  expect(JSON.stringify(view.tree.toJSON())).toContain('Kendi önerini inceleyemezsin');
  expect(view.nodes('send')).toHaveLength(0);
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('failed recovery after uncertain POST keeps block and never resends', async () => {
  const {runtime, client, journal} = setup();
  client.submitInternalCategoryOwnerReview.mockRejectedValueOnce(new Error('timeout'));
  client.getOwnInternalCategoryReviewReceipt.mockRejectedValueOnce(new Error('404'));
  const view = mount(runtime);
  await confirm(view);
  await view.press('send');
  expect(view.nodes('blocked').length).toBeGreaterThan(0);
  await view.press('recover');
  expect(view.nodes('blocked').length).toBeGreaterThan(0);
  expect(journal.observe).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
  await view.press('recover');
  expect(journal.observe).toHaveBeenCalledTimes(1);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
});

test('restart can recover original stored category without a selected category', async () => {
  const {runtime, client, journal} = setup(pending);
  const view = mount(runtime, null);
  expect(view.nodes('preview')).toHaveLength(0);
  await view.press('recover');
  expect(client.getOwnInternalCategoryReviewReceipt).toHaveBeenCalledWith({
    accessToken: session.accessToken, merchantId, storeId, ...pending,
  });
  expect(journal.observe).toHaveBeenCalledTimes(1);
  expect(view.nodes('observed').length).toBeGreaterThan(0);
  expect(runtime.readReadiness).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('background invalidates deferred preview and retained callbacks', async () => {
  const {runtime, journal} = setup();
  let complete!: (value: unknown) => void;
  const deferred = new Promise<unknown>(resolve => {complete = resolve;});
  runtime.readReadiness.mockReturnValueOnce(deferred);
  const view = mount(runtime);
  const old = view.button('preview').props.onPress;
  act(() => {old(); old();});
  act(() => {appState('background'); appState('active');});
  await act(async () => {complete(readiness); await deferred;});
  expect(view.nodes('version')).toHaveLength(0);
  await act(async () => {old();});
  expect(runtime.readReadiness).toHaveBeenCalledTimes(1);
  expect(journal.prepare).not.toHaveBeenCalled();
});

test('scope invalidation during durable prepare does not release lock early or dispatch', async () => {
  const {runtime, client, journal} = setup();
  let complete!: (value: PendingCategoryReview) => void;
  const deferred = new Promise<PendingCategoryReview>(resolve => {complete = resolve;});
  journal.prepare.mockReturnValueOnce(deferred);
  const view = mount(runtime);
  await confirm(view);
  await act(async () => {view.button('send').props.onPress();});
  expect(journal.prepare).toHaveBeenCalledTimes(1);
  view.update(otherCategory);
  expect(view.button('recover').props.disabled).toBe(true);
  await view.press('recover');
  await act(async () => {complete(pending); await deferred;});
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  expect(view.nodes('blocked').length).toBeGreaterThan(0);
  expect(view.button('recover').props.disabled).toBe(false);
});

test('default unavailable, release, non-Android or non-owner cannot expose review actions', () => {
  const {runtime, client, journal} = setup();
  runtime.available.mockReturnValue(false);
  const view = mount(runtime);
  expect(view.nodes('panel')).toHaveLength(0);
  runtime.available.mockReturnValue(true);
  Reflect.set(globalThis, '__DEV__', false);
  view.update();
  expect(view.nodes('panel')).toHaveLength(0);
  Reflect.set(globalThis, '__DEV__', true);
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
  view.update();
  expect(view.nodes('panel')).toHaveLength(0);
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});
  view.update(category, {...session, context: {...session.context,
    merchants: [{...session.context.merchants[0], role: 'MANAGER'}]}});
  expect(view.nodes('panel')).toHaveLength(0);
  expect(runtime.readReadiness).not.toHaveBeenCalled();
  expect(journal.pending).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('existing category panel without injected runtime never exposes operator actions', () => {
  const {client} = setup();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {tree = ReactTestRenderer.create(<InternalCategoryProposalPanel
    palette={getPosPalette('light')} baseUrl={origin} session={session}
    merchantId={merchantId} storeId={storeId}/>);});
  renderers.push(tree);
  expect(tree.root.findAllByProps({testID: 'category-review-operator-panel'})).toHaveLength(0);
  expect(client.context).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('explicit injected parent panel carries the selected category and permits scoped empty recovery', async () => {
  const {runtime, client, journal} = setup();
  const list = jest.fn().mockResolvedValue({merchantId, storeId, page: 0, limit: 20,
    hasNext: false, categories: [category]});
  jest.mocked(createPosApiClient).mockReturnValue({...client,
    listInternalCategoryProposals: list} as unknown as ReturnType<typeof createPosApiClient>);
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {tree = ReactTestRenderer.create(<InternalCategoryProposalPanel
    palette={getPosPalette('light')} baseUrl={origin} session={session}
    merchantId={merchantId} storeId={storeId} categoryReviewRuntime={runtime}/>);});
  renderers.push(tree);
  const nodes = (id: string) => tree.root.findAllByProps({testID: id});
  const press = async (id: string) => {await act(async () => {
    nodes(id).find(node => typeof node.props.onPress === 'function')!.props.onPress();
  });};
  expect(nodes('category-review-operator-preview')).toHaveLength(0);
  await press('category-review-operator-recover');
  expect(nodes('category-review-operator-empty').length).toBeGreaterThan(0);
  expect(client.getOwnInternalCategoryReviewReceipt).not.toHaveBeenCalled();
  await press('internal-category-proposal-refresh');
  await press('internal-category-proposal-products-open-' + categoryId);
  await press('category-review-operator-preview');
  expect(runtime.readReadiness).toHaveBeenCalledWith({
    baseUrl: origin, accessToken: session.accessToken, merchantId, storeId, categoryId,
  });
  expect(nodes('category-review-operator-version').length).toBeGreaterThan(0);
  expect(journal.prepare).not.toHaveBeenCalled();
});

test('in-place bearer change invalidates previously confirmed callback before and after render', async () => {
  const {runtime, client, journal} = setup();
  const mutable = {...session};
  const view = mount(runtime, category, mutable);
  await confirm(view);
  const oldSend = view.button('send').props.onPress;
  mutable.accessToken = 'MEMORY_CHANGED';
  await act(async () => {oldSend();});
  view.update(category, mutable);
  expect(view.nodes('send')).toHaveLength(0);
  mutable.accessToken = session.accessToken;
  view.update(category, mutable);
  await act(async () => {oldSend();});
  expect(view.nodes('version')).toHaveLength(0);
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('in-place selected category change invalidates previously confirmed callback', async () => {
  const {runtime, client, journal} = setup();
  const mutable = {...category};
  const view = mount(runtime, mutable);
  await confirm(view);
  const oldSend = view.button('send').props.onPress;
  mutable.id = otherCategoryId;
  await act(async () => {oldSend();});
  view.update(mutable);
  expect(view.nodes('send')).toHaveLength(0);
  mutable.id = categoryId;
  view.update(mutable);
  await act(async () => {oldSend();});
  expect(view.nodes('version')).toHaveLength(0);
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});
