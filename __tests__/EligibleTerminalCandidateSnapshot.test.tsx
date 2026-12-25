import React from 'react';
import {View} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {useEligibleTerminalState} from '../src/features/terminal/useEligibleTerminalState';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import type {EligiblePosTerminal} from '../src/infrastructure/http/PosApiClient';

const userId = '40eec1c7-04ad-4ca1-8033-893e3aeeec50';
const merchantId = 'a3860064-8c7f-453f-87a8-a1796a831d3d';
const storeId = 'a20a6746-a0ed-4589-869b-08886a4c7978';
const id1 = 'fbda4849-4e02-456d-9ed5-08f4a5ac2fe2';
const id2 = 'cf069079-91c3-48e1-bc1b-ff19e22e75f5';
const session: PosSessionSnapshot = {
  accessToken: 'LOCAL_DUMMY_ONLY',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Onaylı', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'POS-M'}],
  }]},
};

type TerminalState = ReturnType<typeof useEligibleTerminalState>;
let state!: TerminalState;
function Probe({auth = session, baseUrl = 'https://pos.example.test'}: {
  auth?: PosSessionSnapshot | null;
  baseUrl?: string;
}) {
  state = useEligibleTerminalState({
    session: auth, baseUrl, merchantId, storeId,
  });
  return <View testID="terminal-probe"/>;
}

test('accepted terminal ID/code snapshot cannot be changed by caller mutation', () => {
  const response: Array<{id: string; code: string; secret?: string}> = [
    {id: id1, code: 'POS-01', secret: 'DO_NOT_INCLUDE_UNTRUSTED_EXTRA_FIELD'},
  ];
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<Probe/>);});
  try {
    act(() => {expect(state.accept(response)).toBe(true);});
    expect(state.hasLoaded).toBe(true);
    expect(state.terminals).toEqual([{id: id1, code: 'POS-01'}]);
    expect(Object.isFrozen(state.terminals)).toBe(true);
    expect(Object.isFrozen(state.terminals[0])).toBe(true);

    // A mutable HTTP response is NOT a second authorization channel.
    response[0].code = 'ALTERED';
    response[0].id = id2;
    response.push({id: id2, code: 'INJECTED'});
    expect(state.terminals).toEqual([{id: id1, code: 'POS-01'}]);
    expect(state.canSelect({id: id1, code: 'POS-01'})).toBe(true);
    expect(state.canSelect({id: id1, code: 'ALTERED'})).toBe(false);
    expect(state.canSelect({id: id2, code: 'INJECTED'})).toBe(false);
    expect(JSON.stringify(state.terminals)).not.toContain('DO_NOT_INCLUDE');
  } finally {act(() => renderer.unmount());}
});

test('retained old candidate callback cannot revive an old list after refresh or scope rotation', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<Probe/>);});
  try {
    const first: EligiblePosTerminal[] = [{id: id1, code: 'POS-01'}];
    act(() => {state.accept(first);});
    const oldCanSelect = state.canSelect;
    const oldAccept = state.accept;
    expect(oldCanSelect({id: id1, code: 'POS-01'})).toBe(true);

    act(() => {state.clear();});
    expect(oldCanSelect({id: id1, code: 'POS-01'})).toBe(false);
    act(() => {state.accept([{id: id2, code: 'POS-02'}]);});
    expect(oldCanSelect({id: id1, code: 'POS-01'})).toBe(false);
    expect(state.canSelect({id: id2, code: 'POS-02'})).toBe(true);
    expect(state.canSelect({id: id1, code: 'POS-01'})).toBe(false);

    act(() => {renderer.update(
      <Probe auth={{...session, accessToken: 'ROTATED_DUMMY'}}/>,
    );});
    expect(oldAccept(first)).toBe(false);
    expect(oldCanSelect({id: id1, code: 'POS-01'})).toBe(false);
    expect(state.canSelect({id: id2, code: 'POS-02'})).toBe(false);
    expect(state.terminals).toHaveLength(0);
  } finally {act(() => renderer.unmount());}
});


test('same-object actor/context changes retire previous eligible candidate callbacks',()=>{
  const mutable={...session};
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<Probe auth={mutable}/>);});
  try {
    const first=[{id:id1,code:'POS-01'}];
    act(()=>{state.accept(first);});
    const select=state.canSelect;const accept=state.accept;
    const replacement='6d90a095-19d5-4aad-9908-144b43bed051';
    mutable.user={...session.user,id:replacement};
    mutable.context={...session.context,userId:replacement};
    expect(select(first[0])).toBe(false);
    expect(accept(first)).toBe(false);
    act(()=>{renderer.update(<Probe auth={mutable}/>);});
    expect(state.terminals).toHaveLength(0);
    expect(state.canSelect(first[0])).toBe(false);
    act(()=>{state.accept([{id:id2,code:'POS-02'}]);});
    expect(state.canSelect({id:id2,code:'POS-02'})).toBe(true);
  } finally {act(()=>renderer.unmount());}
});
