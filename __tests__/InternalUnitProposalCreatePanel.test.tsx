import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalUnitProposalCreatePanel from '../src/features/catalog/InternalUnitProposalCreatePanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedUnitProposal,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = '1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const merchantId = 'be7ce045-4323-41ed-b7a6-12604f4a495b';
const storeId = 'ad9633af-c14e-4efc-bbba-2ca305a67e76';
const unitId = '81f92bc0-58d6-4830-bb31-ab64ac4802ae';
const receipt: InternalUnverifiedUnitProposal = {
  id: unitId, merchantId, originStoreId: storeId,
  unitCode: 'KG', dimension: 'MASS', proposedFractionalDigits: 3,
  status: 'PROPOSED_UNVERIFIED',
};
function session(role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR' = 'OWNER'):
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
function setClient(proposeInternalUnit: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    proposeInternalUnit,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial: PosSessionSnapshot = session()) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (s: PosSessionSnapshot, store = storeId) => (
    <InternalUnitProposalCreatePanel palette={getPosPalette('light')}
      baseUrl="https://pos.example.test" session={s}
      merchantId={merchantId} storeId={store}/>
  );
  act(() => {renderer = ReactTestRenderer.create(element(initial));});
  const nodes = (id: string) => renderer.root.findAllByProps({testID: id});
  const button = (id: string) => nodes(id)
    .find(x => typeof x.props.onPress === 'function')!;
  const edit = (value: string) => act(() => {
    renderer.root.findByProps({testID: 'internal-unit-create-code'})
      .props.onChangeText(value);
  });
  return {renderer, nodes, button, edit,
    update: (s: PosSessionSnapshot, store = storeId) =>
      act(() => renderer.update(element(s, store))),
    close: () => act(() => renderer.unmount())};
}
function fill(view: ReturnType<typeof render>) {
  view.edit('KG');
  act(() => {
    view.button('internal-unit-create-dimension-MASS').props.onPress();
    view.button('internal-unit-create-digits-3').props.onPress();
  });
}

test('OWNER explicitly selects code, dimension and precision before unapproved POST', async () => {
  const write = jest.fn().mockResolvedValue(receipt); setClient(write);
  const view = render();
  try {
    expect(write).not.toHaveBeenCalled();
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
    fill(view);
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(false);
    const press = view.button('internal-unit-create-submit').props.onPress as () => void;
    await act(async () => {press();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith({
      accessToken: 'TOKEN_A', merchantId, storeId,
      unitCode: 'KG', dimension: 'MASS', proposedFractionalDigits: 3,
    });
    expect(JSON.stringify(view.renderer.toJSON())).toContain('ONAYSIZ');
    expect(JSON.stringify(view.renderer.toJSON())).toContain('manuel yenile');
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
    act(() => {press(); press();});
    expect(write).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('MANAGER can propose but cashier, auditor, foreign store and expired token cannot', () => {
  const write = jest.fn(); setClient(write);
  const view = render(session('MANAGER'));
  try {
    expect(view.nodes('internal-unit-create-panel').length).toBeGreaterThan(0);
    view.update(session('CASHIER'));
    expect(view.nodes('internal-unit-create-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-unit-create-panel')).toHaveLength(0);
    view.update(session('MANAGER'), '5642e806-7713-4f49-ad84-1d0fe41a73b5');
    expect(view.nodes('internal-unit-create-panel')).toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt: '2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-unit-create-panel')).toHaveLength(0);
    expect(write).not.toHaveBeenCalled();
  } finally {view.close();}
});

test.each(['kg', 'KG 2', '', 'TOO_LONG_UNIT_CODE'])(
  'invalid unit code %s never enables submit', code => {
    const write = jest.fn(); setClient(write);
    const view = render();
    try {
      view.edit(code);
      act(() => {
        view.button('internal-unit-create-dimension-MASS').props.onPress();
        view.button('internal-unit-create-digits-3').props.onPress();
      });
      expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
      expect(write).not.toHaveBeenCalled();
    } finally {view.close();}
  },
);

test('explicit zero precision is valid but cannot submit without a selected dimension', () => {
  setClient(jest.fn());
  const view = render();
  try {
    view.edit('EA');
    act(() => {view.button('internal-unit-create-digits-0').props.onPress();});
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
    act(() => {view.button('internal-unit-create-dimension-COUNT').props.onPress();});
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(false);
  } finally {view.close();}
});

test('double tap and retained callback never send twice while pending or after receipt', async () => {
  let resolve!: (value: InternalUnverifiedUnitProposal) => void;
  const pending = new Promise<InternalUnverifiedUnitProposal>(r => {resolve = r;});
  const write = jest.fn().mockReturnValue(pending); setClient(write);
  const view = render();
  try {
    fill(view);
    const press = view.button('internal-unit-create-submit').props.onPress as () => void;
    act(() => {press(); press(); press();});
    expect(write).toHaveBeenCalledTimes(1);
    await act(async () => {resolve(receipt); await pending;});
    act(() => {press();});
    expect(write).toHaveBeenCalledTimes(1);
  } finally {view.close();}
});

test('late response from old token A-B-A cannot appear in a different session', async () => {
  let resolve!: (value: InternalUnverifiedUnitProposal) => void;
  const pending = new Promise<InternalUnverifiedUnitProposal>(r => {resolve = r;});
  setClient(jest.fn().mockReturnValue(pending));
  const first = session(), view = render(first);
  try {
    fill(view);
    act(() => {view.button('internal-unit-create-submit').props.onPress();});
    view.update({...first, accessToken: 'TOKEN_B'});
    view.update(first);
    await act(async () => {resolve(receipt); await pending;});
    expect(JSON.stringify(view.renderer.toJSON())).not.toContain('kaydedildi.');
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
  } finally {view.close();}
});

test('unknown timeout disables all future POST attempts and editing in same scope', async () => {
  const write = jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT'));
  setClient(write);
  const view = render();
  try {
    fill(view);
    const press = view.button('internal-unit-create-submit').props.onPress as () => void;
    await act(async () => {press();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
    act(() => {press();});
    view.edit('EA');
    expect(write).toHaveBeenCalledTimes(1);
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
  } finally {view.close();}
});

test('forged approved response never becomes a usable unit or retries', async () => {
  const write = jest.fn().mockResolvedValue({...receipt, status: 'APPROVED'});
  setClient(write);
  const view = render();
  try {
    fill(view);
    await act(async () => {view.button('internal-unit-create-submit').props.onPress();});
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('BELİRSİZ');
    expect(view.button('internal-unit-create-submit').props.disabled).toBe(true);
  } finally {view.close();}
});
