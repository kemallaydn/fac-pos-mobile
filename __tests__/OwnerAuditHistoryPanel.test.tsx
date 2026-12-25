import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import OwnerAuditHistoryPanel from '../src/features/session/OwnerAuditHistoryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type OwnerAuditEntry,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const id1='7824fb0d-f924-491d-9c75-92c546fbb936';
const id2='735cb0fd-dc2b-4a18-b250-16ee5436b73a';
const date='2026-11-22T10:00:00Z';
const storeEvent:OwnerAuditEntry={
  eventId:id1,action:'STORE_ASSIGNED',occurredAt:date,
  actorUserId:userId,subjectId:userId,storeId,terminalId:null,
};
const terminalEvent:OwnerAuditEntry={
  ...storeEvent,eventId:id2,action:'TERMINAL_ACTIVATED',
};
const session:PosSessionSnapshot={
  accessToken:'valid-owner-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Owner'},
  context:{userId,merchants:[{id:merchantId,name:'Firma',role:'OWNER',
    stores:[{id:storeId,name:'Merkez',code:'ST1'}]}]},
};

function mount(s:PosSessionSnapshot=session) {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const element=(data:PosSessionSnapshot,activeStore:string=storeId)=>
    <OwnerAuditHistoryPanel palette={getPosPalette('light')}
      baseUrl="https://pos.example.test" session={data}
      merchantId={merchantId} storeId={activeStore}/>;
  act(()=>{renderer=ReactTestRenderer.create(element(s));});
  const click=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')?.props.onPress();
  const rows=(id:string)=>renderer.root.findAllByProps({testID:'owner-audit-row-'+id});
  return {renderer,click,rows,update:(data:PosSessionSnapshot,store:string=storeId)=>
    act(()=>renderer.update(element(data,store)))};
}

test('OWNER must explicitly load, receives only allowed audit metadata',async()=>{
  const ownerAuditHistory=jest.fn().mockResolvedValue({
    merchantId,events:[storeEvent],nextBeforeAt:null,nextBeforeId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  expect(ownerAuditHistory).not.toHaveBeenCalled();
  await act(async()=>{view.click('owner-audit-load');});
  expect(ownerAuditHistory).toHaveBeenCalledWith({
    accessToken:'valid-owner-token',merchantId,limit:20,
  });
  expect(view.rows(id1).length).toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('manager cannot view or query audit events',()=>{
  const ownerAuditHistory=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const manager:PosSessionSnapshot={...session,context:{
    userId,merchants:[{...session.context.merchants[0],role:'MANAGER'}],
  }};
  const view=mount(manager);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-panel'})).toHaveLength(0);
  expect(ownerAuditHistory).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('local staff/terminal filters never generate additional requests',async()=>{
  const ownerAuditHistory=jest.fn().mockResolvedValue({
    merchantId,events:[storeEvent,terminalEvent],nextBeforeAt:null,nextBeforeId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.rows(id1).length).toBeGreaterThan(0);
  expect(view.rows(id2).length).toBeGreaterThan(0);
  act(()=>{view.click('owner-audit-filter-STAFF');});
  expect(view.rows(id1).length).toBeGreaterThan(0);
  expect(view.rows(id2)).toHaveLength(0);
  act(()=>{view.click('owner-audit-filter-TERMINAL');});
  expect(view.rows(id1)).toHaveLength(0);
  expect(view.rows(id2).length).toBeGreaterThan(0);
  expect(ownerAuditHistory).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('next page uses exact composite cursor and appends without repeating',async()=>{
  const nextDate='2026-11-20T10:00:00Z';
  const values=Array.from({length:20},(_,i):OwnerAuditEntry=>({
    ...storeEvent,eventId:String(i).padStart(8,'0')+'-aaaa-4bbb-8ccc-000000000001',
    occurredAt:nextDate,
  }));
  const cursor=values[19].eventId;
  const ownerAuditHistory=jest.fn()
    .mockResolvedValueOnce({
      merchantId,events:values,nextBeforeAt:nextDate,nextBeforeId:cursor,
    })
    .mockResolvedValueOnce({
      merchantId,events:[terminalEvent],nextBeforeAt:null,nextBeforeId:null,
    });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.click('owner-audit-more');});
  expect(ownerAuditHistory).toHaveBeenNthCalledWith(2,{
    accessToken:'valid-owner-token',merchantId,limit:20,
    beforeAt:nextDate,beforeId:cursor,
  });
  expect(view.rows(id2).length).toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('403 returns no list, and store switch removes all previous event details',async()=>{
  const ownerAuditHistory=jest.fn()
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403))
    .mockResolvedValueOnce({merchantId,events:[storeEvent],nextBeforeAt:null,nextBeforeId:null});
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.rows(id1)).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-notice'}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.rows(id1).length).toBeGreaterThan(0);
  view.update(session,'aaaaaaa0-dc2b-4a18-b250-16ee5436b73a');
  expect(view.rows(id1)).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-panel'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('revoked OWNER access during later page removes old audit events and cursor',async()=>{
  const entries=Array.from({length:20},(_,i):OwnerAuditEntry=>({
    ...storeEvent,eventId:String(i+1).padStart(8,'0')+'-bbbb-4ccc-8ddd-000000000001',
  }));
  const ownerAuditHistory=jest.fn()
    .mockResolvedValueOnce({merchantId,events:entries,nextBeforeAt:date,
      nextBeforeId:entries[19].eventId})
    .mockRejectedValueOnce(new PosApiFailure('UNAUTHORIZED',401));
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.rows(entries[0].eventId).length).toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.click('owner-audit-more');});
  expect(view.rows(entries[0].eventId)).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'})).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-notice'}).length)
    .toBeGreaterThan(0);
  act(()=>view.renderer.unmount());
});

test('same-token owner role downgrade and restoration never restores cached audit history',async()=>{
  const ownerAuditHistory=jest.fn().mockResolvedValue({
    merchantId,events:[storeEvent],nextBeforeAt:null,nextBeforeId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.rows(id1).length).toBeGreaterThan(0);
  const downgraded:PosSessionSnapshot={
    ...session,context:{...session.context,merchants:[
      {...session.context.merchants[0],role:'MANAGER'},
    ]},
  };
  view.update(downgraded);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-panel'}))
    .toHaveLength(0);
  view.update(session);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-panel'}).length)
    .toBeGreaterThan(0);
  expect(view.rows(id1)).toHaveLength(0);
  expect(ownerAuditHistory).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('malformed later audit page purges all earlier events and cursor',async()=>{
  const entries=Array.from({length:20},(_,i):OwnerAuditEntry=>({
    ...storeEvent,eventId:String(i+1).padStart(8,'0')+'-aaaa-4bbb-8ccc-000000000001',
  }));
  const ownerAuditHistory=jest.fn()
    .mockResolvedValueOnce({merchantId,events:entries,nextBeforeAt:date,
      nextBeforeId:entries[19].eventId})
    .mockRejectedValueOnce(new PosApiFailure('INVALID_RESPONSE'));
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerAuditHistory,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();
  await act(async()=>{view.click('owner-audit-load');});
  expect(view.rows(entries[0].eventId).length).toBeGreaterThan(0);
  await act(async()=>{view.click('owner-audit-more');});
  expect(view.rows(entries[0].eventId)).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'}))
    .toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-audit-notice'}).length)
    .toBeGreaterThan(0);
  act(()=>view.renderer.unmount());
});

test('background switch removes previously loaded audit data without auto-refetch',async()=>{
  let notify: ((state: 'background' | 'active') => void) | undefined;
  const listener = jest.spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, callback) => {
      notify = callback as (state: 'background' | 'active') => void;
      return {remove: jest.fn()} as ReturnType<typeof AppState.addEventListener>;
    });
  try {
    const ownerAuditHistory=jest.fn().mockResolvedValue({
      merchantId,events:[storeEvent],nextBeforeAt:null,nextBeforeId:null,
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      ownerAuditHistory,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view=mount();
    await act(async()=>{view.click('owner-audit-load');});
    expect(view.rows(id1).length).toBeGreaterThan(0);
    act(()=>notify?.('background'));
    expect(view.rows(id1)).toHaveLength(0);
    expect(view.renderer.root.findAllByProps({testID:'owner-audit-more'}))
      .toHaveLength(0);
    act(()=>notify?.('active'));
    expect(view.rows(id1)).toHaveLength(0);
    expect(ownerAuditHistory).toHaveBeenCalledTimes(1);
    act(()=>view.renderer.unmount());
  } finally {
    listener.mockRestore();
  }
});

const priorAuditState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorAuditState;});

test('retained cursor cannot replay old page or borrow in-place changed owner bearer',async()=>{
  const listener=jest.spyOn(AppState,'addEventListener').mockImplementation(()=>({remove:jest.fn()}));
  const actor={...session};const first={merchantId,events:[storeEvent],nextBeforeAt:date,nextBeforeId:id1};
  const second={merchantId,events:[terminalEvent],nextBeforeAt:null,nextBeforeId:null};
  const api=jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValue(first);
  jest.mocked(createPosApiClient).mockReturnValue({ownerAuditHistory:api} as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount(actor);
  const press=(id:string)=>view.renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!.props.onPress as ()=>void;
  await act(async()=>{press('owner-audit-load')();});const oldMore=press('owner-audit-more');
  await act(async()=>{oldMore();});expect(api).toHaveBeenCalledTimes(2);
  await act(async()=>{oldMore();});expect(api).toHaveBeenCalledTimes(2);
  expect(view.rows(id2).length).toBeGreaterThan(0);
  const oldLoad=press('owner-audit-load');actor.accessToken='NEW_OWNER_JWT';
  act(()=>oldLoad());expect(api).toHaveBeenCalledTimes(2);
  view.update(actor);expect(view.rows(id1)).toHaveLength(0);expect(view.rows(id2)).toHaveLength(0);
  await act(async()=>{press('owner-audit-load')();});
  expect(api).toHaveBeenCalledWith({accessToken:'NEW_OWNER_JWT',merchantId,limit:20});
  act(()=>view.renderer.unmount());listener.mockRestore();
});

test('unknown lifecycle blocks old owner audit GET and late data before event',async()=>{
  type State=import('react-native').AppStateStatus;
  let emit!:(state:State)=>void;const listener=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,fn)=>{emit=fn;return {remove:jest.fn()};});
  let finish!:(value:unknown)=>void;const pending=new Promise(resolve=>{finish=resolve;});
  const body={merchantId,events:[storeEvent],nextBeforeAt:null,nextBeforeId:null};
  const api=jest.fn().mockReturnValueOnce(pending).mockResolvedValue(body);
  jest.mocked(createPosApiClient).mockReturnValue({ownerAuditHistory:api} as unknown as ReturnType<typeof createPosApiClient>);
  const view=mount();const press=()=>view.renderer.root.findAllByProps({testID:'owner-audit-load'}).find(n=>typeof n.props.onPress==='function')!.props.onPress as ()=>void;
  try{
    const stale=press();AppState.currentState='unknown';act(()=>stale());expect(api).not.toHaveBeenCalled();
    AppState.currentState='active';act(()=>stale());expect(api).toHaveBeenCalledTimes(1);
    AppState.currentState='unknown';await act(async()=>{finish(body);await pending;});expect(view.rows(id1)).toHaveLength(0);
    act(()=>emit('unknown'));act(()=>{AppState.currentState='active';emit('active');});
    act(()=>stale());expect(api).toHaveBeenCalledTimes(1);
    await act(async()=>{press()();});expect(api).toHaveBeenCalledTimes(2);expect(view.rows(id1).length).toBeGreaterThan(0);
  }finally{act(()=>view.renderer.unmount());listener.mockRestore();}
});
