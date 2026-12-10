import React from 'react';
import {AppState,type AppStateStatus} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ReconciliationReviewPanel from '../src/features/session/ReconciliationReviewPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const caseId='7824fb0d-f924-491d-9c75-92c546fbb936';
const session:PosSessionSnapshot={
  accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Operator'},
  context:{userId,merchants:[{id:merchantId,name:'Merchant',role:'MANAGER',
    stores:[{id:storeId,name:'Store',code:'S'}]}]},
};
const originalAppState=AppState.currentState;
beforeEach(()=>{
  AppState.currentState='active';
  jest.mocked(createPosApiClient).mockReset();
});
afterEach(()=>{jest.restoreAllMocks();AppState.currentState=originalAppState;});

function component(snapshot:PosSessionSnapshot) {
  return <ReconciliationReviewPanel palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={snapshot} merchantId={merchantId} storeId={storeId}/>;
}

test('manager explicitly loads metadata and later denied read removes records',async()=>{
  const review=jest.fn().mockResolvedValueOnce({merchantId,storeId,page:0,hasNext:false,
    entries:[{caseId,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T10:00:00Z'}]})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'));
  jest.mocked(createPosApiClient).mockReturnValue(
    {reconciliationReview: review} as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const load=()=>renderer.root.findAllByProps({testID:'reconciliation-review-load'})
    .find(node=>typeof node.props.onPress==='function')!;
  expect(review).not.toHaveBeenCalled();
  await act(async()=>{load().props.onPress();});
  expect(review).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,page:0,limit:20});
  expect(renderer.root.findAllByProps({testID:'reconciliation-case-'+caseId}).length).toBeGreaterThan(0);
  await act(async()=>{load().props.onPress();});
  expect(renderer.root.findAllByProps({testID:'reconciliation-case-'+caseId})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID:'reconciliation-review-notice'})[0].props.children)
    .toContain('kapalı');
  act(()=>renderer.unmount());
});

test('cashier sees no review panel and sends no request',()=>{
  const cashier:PosSessionSnapshot={...session,context:{...session.context,
    merchants:session.context.merchants.map(m=>({...m,role:'CASHIER'}))}};
  jest.mocked(createPosApiClient).mockClear();
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(cashier));});
  expect(renderer.toJSON()).toBeNull();
  expect(createPosApiClient).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

const otherCaseId='7e9b809c-9d50-44d7-b2a6-723914af107c';
const page=(number:number,id:string,hasNext=false)=>({merchantId,storeId,page:number,hasNext,
  entries:[{caseId:id,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T10:00:00Z'}]});

test.each(['light','dark'] as const)(
  '%s consumed and obsolete reconciliation page callbacks cannot clear a newer page',
  async scheme=>{
    const first=page(0,caseId,true),second=page(1,otherCaseId);
    let resolve!:(response:typeof first)=>void;
    const waiting=new Promise<typeof first>(r=>{resolve=r;});
    const review=jest.fn().mockReturnValueOnce(waiting)
      .mockResolvedValueOnce(second).mockResolvedValue(first);
    jest.mocked(createPosApiClient).mockReturnValue({
      reconciliationReview:review,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const element=(snapshot:PosSessionSnapshot)=><ReconciliationReviewPanel
      palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
      session={snapshot} merchantId={merchantId} storeId={storeId}/>;
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    act(()=>{renderer=ReactTestRenderer.create(element(session));});
    const press=(id:string)=>renderer.root.findAllByProps({testID:id})
      .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
    const rows=(id:string)=>renderer.root.findAllByProps({testID:'reconciliation-case-'+id});
    try {
      const oldLoad=press('reconciliation-review-load');
      act(()=>{oldLoad();oldLoad();});
      expect(review).toHaveBeenCalledTimes(1);
      const disabledLoad=press('reconciliation-review-load');
      await act(async()=>{resolve(first);await waiting;});
      expect(rows(caseId).length).toBeGreaterThan(0);
      const oldNext=press('reconciliation-review-next');
      await act(async()=>{oldNext();});
      expect(review).toHaveBeenNthCalledWith(2,{accessToken:'jwt-test',merchantId,storeId,page:1,limit:20});
      await act(async()=>{oldLoad();disabledLoad();oldNext();});
      expect(review).toHaveBeenCalledTimes(2);
      expect(rows(otherCaseId).length).toBeGreaterThan(0);
      expect(rows(caseId)).toHaveLength(0);
      const priorScope=press('reconciliation-review-load');
      act(()=>renderer.update(element({...session,accessToken:'rotated-test'})));
      act(()=>renderer.update(element(session)));
      await act(async()=>{priorScope();oldNext();});
      expect(review).toHaveBeenCalledTimes(2);
      expect(rows(otherCaseId)).toHaveLength(0);
      await act(async()=>{press('reconciliation-review-load')();});
      expect(review).toHaveBeenCalledTimes(3);
      expect(rows(caseId).length).toBeGreaterThan(0);
    } finally {act(()=>renderer.unmount());}
  },
);

test('inactive state denies old dispatch and late response; resume requires fresh action',async()=>{
  let change!:(state:AppStateStatus)=>void;
  jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{
    change=listener;return {remove:jest.fn()};
  });
  const first=page(0,caseId);
  let resolve!:(response:typeof first)=>void;
  const waiting=new Promise<typeof first>(r=>{resolve=r;});
  const review=jest.fn().mockReturnValueOnce(waiting).mockResolvedValue(first);
  jest.mocked(createPosApiClient).mockReturnValue({
    reconciliationReview:review,
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const press=()=>renderer.root.findAllByProps({testID:'reconciliation-review-load'})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  const rows=()=>renderer.root.findAllByProps({testID:'reconciliation-case-'+caseId});
  try {
    const old=press();
    AppState.currentState='inactive';
    act(()=>old());
    expect(review).not.toHaveBeenCalled();
    AppState.currentState='active';
    act(()=>old());
    expect(review).toHaveBeenCalledTimes(1);
    AppState.currentState='background';
    await act(async()=>{resolve(first);await waiting;});
    expect(rows()).toHaveLength(0);
    act(()=>change('background'));
    const background=press();
    act(()=>{AppState.currentState='active';change('active');});
    await act(async()=>{old();background();});
    expect(review).toHaveBeenCalledTimes(1);
    await act(async()=>{press()();});
    expect(review).toHaveBeenCalledTimes(2);
    expect(rows().length).toBeGreaterThan(0);
  } finally {act(()=>renderer.unmount());}
});
