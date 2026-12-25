import React from 'react';
import {AppState, Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import OwnerRosterPanel from '../src/features/session/OwnerRosterPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure, type OperatorRosterEntry} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const ownerId='7824fb0d-f924-491d-9c75-92c546fbb936';
const owner:OperatorRosterEntry={
  userId:ownerId,displayName:'İşletme sahibi',role:'OWNER',
  posUserActive:true,allActiveStores:true,assignedStoreIds:[],
};
const session:PosSessionSnapshot={
  accessToken:'owner-session',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Sahip'},
  context:{userId,merchants:[{id:merchantId,name:'Mağaza',role:'OWNER',
    stores:[{id:storeId,name:'Merkez',code:'ST1'}]}]},
};

function render(initialSession:PosSessionSnapshot=session) {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const component=(s:PosSessionSnapshot,store:string=storeId)=><OwnerRosterPanel
    palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={s} merchantId={merchantId} storeId={store}/>;
  act(()=>{renderer=ReactTestRenderer.create(component(initialSession));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!;
  return {renderer,button,update:(s:PosSessionSnapshot,store:string=storeId)=>
    act(()=>renderer.update(component(s,store)))};
}

test('verified owner explicitly loads own roster without any edit action',async()=>{
  const ownerOperatorRoster=jest.fn().mockResolvedValue({
    merchantId,operators:[owner],nextAfterUserId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  expect(ownerOperatorRoster).not.toHaveBeenCalled();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(ownerOperatorRoster).toHaveBeenCalledWith({
    accessToken:'owner-session',merchantId,limit:20,
  });
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId})).not.toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('manager has no roster panel and cannot even start a fetch',async()=>{
  const ownerOperatorRoster=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const manager:PosSessionSnapshot={...session,context:{
    userId,merchants:[{...session.context.merchants[0],role:'MANAGER'}],
  }};
  const view=render(manager);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-panel'})).toHaveLength(0);
  expect(ownerOperatorRoster).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('changing selected store clears shown employee names and refuses old page',async()=>{
  const ownerOperatorRoster=jest.fn().mockResolvedValue({
    merchantId,operators:[owner],nextAfterUserId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId})).not.toHaveLength(0);
  view.update(session,'735cb0fd-dc2b-4a18-b250-16ee5436b73a');
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId})).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-load'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('revoked access never exposes a partial roster',async()=>{
  const ownerOperatorRoster=jest.fn().mockRejectedValue(new PosApiFailure('FORBIDDEN',403));
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId})).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-notice'})[0].props.children)
    .toContain('yalnızca yetkili işletme sahibi');
  act(()=>view.renderer.unmount());
});

test('paging appends only the next server page; duplicate responses do not add entries',async()=>{
  const rows:OperatorRosterEntry[]=Array.from({length:20},(_,i)=>({
    ...owner,userId:String(i+1).padStart(8,'0')+'-aaaa-4bbb-8ccc-000000000001',
    role:'CASHIER',allActiveStores:false,assignedStoreIds:[storeId],
  }));
  const after=rows[19].userId;
  const second={...owner, userId:'fed7f890-15cd-42e2-bc10-6f08145c5e50'};
  const ownerOperatorRoster=jest.fn()
    .mockResolvedValueOnce({merchantId,operators:rows,nextAfterUserId:after})
    .mockResolvedValueOnce({merchantId,operators:[second],nextAfterUserId:null});
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'})).not.toHaveLength(0);
  await act(async()=>{view.button('owner-roster-more').props.onPress();});
  expect(ownerOperatorRoster).toHaveBeenNthCalledWith(2,{
    accessToken:'owner-session',merchantId,limit:20,afterUserId:after,
  });
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+second.userId})).not.toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('name and role filters search only loaded staff, with Turkish casing and scoped store label',async()=>{
  const cashier:OperatorRosterEntry={...owner,
    userId:'bc0a2793-b7a3-4325-9866-36b5657a514b',displayName:'İpek Kasiyer',
    role:'CASHIER',allActiveStores:false,assignedStoreIds:[storeId]};
  const other:OperatorRosterEntry={...owner,
    userId:'79564dae-e4e9-40c3-970c-338d22f42d48',displayName:'Işıl Denetçi',
    role:'AUDITOR',allActiveStores:false,assignedStoreIds:[]};
  const ownerOperatorRoster=jest.fn().mockResolvedValue({
    merchantId,operators:[owner,cashier,other],nextAfterUserId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+cashier.userId})).not.toHaveLength(0);
  act(()=>view.renderer.root.findAllByProps({testID:'owner-roster-search'})
    .find(node=>typeof node.props.onChangeText==='function')!.props.onChangeText('İPEK'));
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+cashier.userId})).not.toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId})).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+other.userId})).toHaveLength(0);
  act(()=>view.button('owner-roster-filter-AUDITOR').props.onPress());
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+cashier.userId})).toHaveLength(0);
  act(()=>view.button('owner-roster-filter-CASHIER').props.onPress());
  const row=view.renderer.root.findAllByProps({testID:'owner-roster-row-'+cashier.userId})[0];
  expect(row.findAllByType(Text).some(node =>
    String(node.props.children).includes('Merkez'))).toBe(true);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-filter-summary'}).length)
    .toBeGreaterThan(0);
  expect(ownerOperatorRoster).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('revoked OWNER access on a later page erases previously loaded staff and cursor', async()=>{
  const ids=Array.from({length:20},(_,i)=>({
    ...owner,userId:String(i+1).padStart(8,'0')+'-aaaa-4bbb-8ccc-000000000001',
  }));
  const lastId=ids[19].userId;
  const ownerOperatorRoster=jest.fn()
    .mockResolvedValueOnce({merchantId,operators:ids,nextAfterUserId:lastId})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403));
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'}).length).toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ids[0].userId}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.button('owner-roster-more').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ids[0].userId}))
    .toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'})).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-notice'}).length)
    .toBeGreaterThan(0);
  act(()=>view.renderer.unmount());
});

test('same-token context role downgrade and later restore never revives stale roster',async()=>{
  const ownerOperatorRoster=jest.fn().mockResolvedValue({
    merchantId,operators:[owner],nextAfterUserId:null,
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId}).length)
    .toBeGreaterThan(0);

  const downgraded:PosSessionSnapshot={
    ...session,context:{...session.context,merchants:[
      {...session.context.merchants[0],role:'MANAGER'},
    ]},
  };
  view.update(downgraded);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-panel'})).toHaveLength(0);

  view.update(session);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-panel'}).length)
    .toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId}))
    .toHaveLength(0);
  expect(ownerOperatorRoster).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('malformed next page clears previously verified staff and invalidates cursor',async()=>{
  const rows:OperatorRosterEntry[]=Array.from({length:20},(_,i)=>({
    ...owner,userId:String(i+1).padStart(8,'0')+'-aaaa-4bbb-8ccc-000000000001',
  }));
  const ownerOperatorRoster=jest.fn()
    .mockResolvedValueOnce({merchantId,operators:rows,nextAfterUserId:rows[19].userId})
    .mockRejectedValueOnce(new PosApiFailure('INVALID_RESPONSE'));
  jest.mocked(createPosApiClient).mockReturnValue({
    ownerOperatorRoster,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  await act(async()=>{view.button('owner-roster-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+rows[0].userId}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.button('owner-roster-more').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+rows[0].userId}))
    .toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'}))
    .toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'owner-roster-notice'})[0].props.children)
    .toContain('doğrulanamadı');
  act(()=>view.renderer.unmount());
});

test('background switch clears roster and requires explicit fetch on foreground',async()=>{
  let notify: ((state: 'background' | 'active') => void) | undefined;
  const listener = jest.spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, callback) => {
      notify = callback as (state: 'background' | 'active') => void;
      return {remove: jest.fn()} as ReturnType<typeof AppState.addEventListener>;
    });
  try {
    const ownerOperatorRoster=jest.fn().mockResolvedValue({
      merchantId,operators:[owner],nextAfterUserId:null,
    });
    jest.mocked(createPosApiClient).mockReturnValue({
      ownerOperatorRoster,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view=render();
    await act(async()=>{view.button('owner-roster-load').props.onPress();});
    expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId}).length)
      .toBeGreaterThan(0);
    act(()=>notify?.('background'));
    expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId}))
      .toHaveLength(0);
    expect(view.renderer.root.findAllByProps({testID:'owner-roster-more'}))
      .toHaveLength(0);
    act(()=>notify?.('active'));
    expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId}))
      .toHaveLength(0);
    expect(ownerOperatorRoster).toHaveBeenCalledTimes(1);
    act(()=>view.renderer.unmount());
  } finally {
    listener.mockRestore();
  }
});

const priorRosterState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorRosterState;});

test('old roster page cannot replay or borrow an in-place rotated owner bearer',async()=>{
  const listener=jest.spyOn(AppState,'addEventListener').mockImplementation(()=>({remove:jest.fn()}));
  const actor={...session};const secondId='bbbbbbbb-aaaa-4bbb-8ccc-000000000001';
  const first={merchantId,operators:[owner],nextAfterUserId:ownerId};
  const second={merchantId,operators:[{...owner,userId:secondId,displayName:'İkinci'}],nextAfterUserId:null};
  const api=jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValue(first);
  jest.mocked(createPosApiClient).mockReturnValue({ownerOperatorRoster:api} as unknown as ReturnType<typeof createPosApiClient>);
  const view=render(actor);
  try{
    await act(async()=>{view.button('owner-roster-load').props.onPress();});
    const stale=view.button('owner-roster-more').props.onPress;
    await act(async()=>{stale();});expect(api).toHaveBeenCalledTimes(2);
    await act(async()=>{stale();});expect(api).toHaveBeenCalledTimes(2);
    expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+secondId}).length).toBeGreaterThan(0);
    const oldLoad=view.button('owner-roster-load').props.onPress;
    actor.accessToken='NEW_OWNER_JWT';act(()=>oldLoad());expect(api).toHaveBeenCalledTimes(2);
    view.update(actor);expect(view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId})).toHaveLength(0);
    await act(async()=>{view.button('owner-roster-load').props.onPress();});
    expect(api).toHaveBeenCalledWith({accessToken:'NEW_OWNER_JWT',merchantId,limit:20});
  }finally{act(()=>view.renderer.unmount());listener.mockRestore();}
});

test('unknown foreground blocks staff read and discards late identities before event',async()=>{
  type State=import('react-native').AppStateStatus;
  let emit!:(state:State)=>void;const listener=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,fn)=>{emit=fn;return {remove:jest.fn()};});
  let finish!:(value:unknown)=>void;const pending=new Promise(resolve=>{finish=resolve;});
  const body={merchantId,operators:[owner],nextAfterUserId:null};
  const api=jest.fn().mockReturnValueOnce(pending).mockResolvedValue(body);
  jest.mocked(createPosApiClient).mockReturnValue({ownerOperatorRoster:api} as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();const rows=()=>view.renderer.root.findAllByProps({testID:'owner-roster-row-'+ownerId});
  try{
    const stale=view.button('owner-roster-load').props.onPress;
    AppState.currentState='unknown';act(()=>stale());expect(api).not.toHaveBeenCalled();
    AppState.currentState='active';act(()=>stale());expect(api).toHaveBeenCalledTimes(1);
    AppState.currentState='unknown';await act(async()=>{finish(body);await pending;});expect(rows()).toHaveLength(0);
    act(()=>emit('unknown'));act(()=>{AppState.currentState='active';emit('active');});
    act(()=>stale());expect(api).toHaveBeenCalledTimes(1);
    await act(async()=>{view.button('owner-roster-load').props.onPress();});
    expect(api).toHaveBeenCalledTimes(2);expect(rows().length).toBeGreaterThan(0);
  }finally{act(()=>view.renderer.unmount());listener.mockRestore();}
});
