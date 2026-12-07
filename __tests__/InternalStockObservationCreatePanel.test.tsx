import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalStockObservationCreatePanel from '../src/features/catalog/InternalStockObservationCreatePanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedUnitProposal,
  type InternalUnverifiedStockObservation,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const productId = 'a5643907-0e37-48e1-8ab9-292ee0c5aa81';
const unitId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const unit: InternalUnverifiedUnitProposal = {
  id: unitId, merchantId, originStoreId: '5642e806-7713-4f49-ad84-1d0fe41a73b5',
  unitCode: 'EA', dimension: 'COUNT', proposedFractionalDigits: 0,
  status: 'PROPOSED_UNVERIFIED',
};
const receipt: InternalUnverifiedStockObservation = {
  id: '6c6af173-bb37-4fc2-8b7a-d268d7099ba2',
  merchantId, storeId, productId, unitProposalId: unitId,
  quantityAtoms: 1500, status: 'PROPOSED_UNVERIFIED',
};
const page = (units: readonly InternalUnverifiedUnitProposal[], n=0,
  hasNext=false) => ({merchantId, storeId, page: n, limit: 20, hasNext, units});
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
function setClient(read = jest.fn().mockResolvedValue(page([unit])),
    write = jest.fn().mockResolvedValue(receipt)) {
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalUnitProposals: read,
    proposeInternalStockObservation: write,
  } as unknown as ReturnType<typeof createPosApiClient>);
  return {read, write};
}
function render(initial: PosSessionSnapshot = session()) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const onCancel = jest.fn();
  const element = (s: PosSessionSnapshot, store = storeId,
      product = productId) => (
    <InternalStockObservationCreatePanel
      palette={getPosPalette('light')} baseUrl="https://pos.example.test"
      session={s} merchantId={merchantId} storeId={store}
      productId={product} onCancel={onCancel}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const nodes = (id: string) => renderer.root.findAllByProps({testID: id});
  const button = (id: string) => nodes(id)
    .find(x => typeof x.props.onPress === 'function')!;
  const edit = (value: string) => act(() => {
    renderer.root.findByProps({testID: 'internal-stock-create-quantity'})
      .props.onChangeText(value);
  });
  return {renderer, onCancel, nodes, button, edit,
    update: (s: PosSessionSnapshot, store = storeId, product = productId) =>
      act(() => renderer.update(element(s, store, product))),
    close: () => act(() => renderer.unmount())};
}
async function choose(view: ReturnType<typeof render>) {
  await act(async () => {view.button('internal-stock-create-load-units').props.onPress();});
  act(() => {view.button('internal-stock-create-select-' + unitId).props.onPress();});
}

test('OWNER manually loads a same-merchant unverified unit, submits ONE observation', async () => {
  const {read, write} = setClient();
  const view = render();
  try {
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(view.button('internal-stock-create-submit').props.disabled).toBe(true);
    await choose(view);
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, page: 0, limit: 20,
    });
    view.edit('1500');
    expect(view.button('internal-stock-create-submit').props.disabled).toBe(false);
    await act(async () => {view.button('internal-stock-create-submit').props.onPress();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, productId,
      unitProposalId: unitId, quantityAtoms: 1500,
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BU STOK BAKİYESİ DEĞİLDİR');
    expect(view.button('internal-stock-create-submit').props.disabled).toBe(true);
  } finally {view.close();}
});

test('MANAGER allowed; cashier/auditor/foreign store/expired login never sees form', () => {
  const {read, write} = setClient();
  const view = render(session('MANAGER'));
  try {
    expect(view.nodes('internal-stock-create-panel').length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.nodes('internal-stock-create-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-stock-create-panel')).toHaveLength(0);
    view.update(session('MANAGER'), 'bad7a6a3-c14e-4efc-bbba-2ca305a67e76');
    expect(view.nodes('internal-stock-create-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-stock-create-panel')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test.each(['1.5', '-1', '1e3', '01', '1000000000001', '', '1,000', 'NaN'])(
  'invalid atoms %s never POSTs a count', async quantity => {
    const {write} = setClient();
    const view = render();
    try {
      await choose(view);
      view.edit(quantity);
      expect(view.button('internal-stock-create-submit').props.disabled).toBe(true);
      expect(write).not.toHaveBeenCalled();
    } finally {view.close();}
  },
);

test('zero atoms is a valid observation, not an available stock balance', async () => {
  const result = {...receipt, quantityAtoms: 0};
  const {write} = setClient(undefined, jest.fn().mockResolvedValue(result));
  const view = render();
  try {
    await choose(view);
    view.edit('0');
    await act(async () => {view.button('internal-stock-create-submit').props.onPress();});
    expect(write).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId, productId,
      unitProposalId: unitId, quantityAtoms: 0,
    });
  } finally {view.close();}
});

test('duplicate rapid submit presses cannot append the same count twice', async () => {
  let resolve!: (value: InternalUnverifiedStockObservation) => void;
  const pending = new Promise<InternalUnverifiedStockObservation>(r => {resolve = r;});
  const {write} = setClient(undefined, jest.fn().mockReturnValue(pending));
  const view = render();
  try {
    await choose(view);
    view.edit('1500');
    const press = view.button('internal-stock-create-submit').props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(write).toHaveBeenCalledTimes(1);
    await act(async () => {resolve(receipt); await pending;});
    act(() => {press();});
    expect(write).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('old A-B-A bearer cannot restore an in-flight candidate unit page', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const {write} = setClient(jest.fn().mockReturnValue(pending));
  const first = session(), view = render(first);
  try {
    act(() => {view.button('internal-stock-create-load-units').props.onPress();});
    view.update({...first, accessToken: 'TOKEN_B'});
    view.update(first);
    await act(async () => {resolve(page([unit])); await pending;});
    expect(view.nodes('internal-stock-create-select-' + unitId)).toHaveLength(0);
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('403 or cross merchant unit never remains selectable', async () => {
  const {write} = setClient(jest.fn()
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'))
    .mockResolvedValueOnce(page([{...unit, merchantId: storeId}])));
  const view = render();
  try {
    await act(async () => {view.button('internal-stock-create-load-units').props.onPress();});
    expect(view.nodes('internal-stock-create-select-' + unitId)).toHaveLength(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkin yok');
    await act(async () => {view.button('internal-stock-create-load-units').props.onPress();});
    expect(view.nodes('internal-stock-create-select-' + unitId)).toHaveLength(0);
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test('unknown POST timeout locks subsequent sends and unit refresh', async () => {
  const {write} = setClient(undefined,
    jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT')));
  const view = render();
  try {
    await choose(view);
    view.edit('1500');
    const press = view.button('internal-stock-create-submit').props.onPress as () => void;
    await act(async () => {press();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
    expect(view.button('internal-stock-create-submit').props.disabled).toBe(true);
    expect(view.button('internal-stock-create-load-units').props.disabled).toBe(true);
    act(() => {press();});
    expect(write).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('old confirmed result for wrong unit is never inventory authorization', async () => {
  const {write} = setClient(undefined, jest.fn().mockResolvedValue({
    ...receipt, unitProposalId: productId,
  }));
  const view = render();
  try {
    await choose(view);
    view.edit('1500');
    await act(async () => {view.button('internal-stock-create-submit').props.onPress();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
  } finally {view.close();}
});
