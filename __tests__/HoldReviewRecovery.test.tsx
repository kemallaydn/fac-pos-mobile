import React from 'react';
import {AppState,type AppStateStatus} from 'react-native';
import ReactTestRenderer,{act} from 'react-test-renderer';
import HoldReviewRecoveryPanel from '../src/features/recovery/HoldReviewRecoveryPanel';
import {inspectPendingHoldReview} from '../src/features/recovery/inspectPendingHoldReview';
import {createHoldReviewRead,readPendingHoldReview} from '../src/infrastructure/sqlite/HoldReviewRead';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import {getPosPalette} from '../src/design-system/posTheme';

jest.mock('../src/infrastructure/sqlite/HoldReviewRead',()=>({
  ...jest.requireActual('../src/infrastructure/sqlite/HoldReviewRead'),readPendingHoldReview:jest.fn(),
}));
jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),createPosApiClient:jest.fn(),
}));
const uid=(n:number)=>'47b92363-b8a2-4cc3-8dc1-a27782a282'+String(n).padStart(2,'0');
const actorId=uid(1),merchantId=uid(2),storeId=uid(3),terminalId=uid(4),
  clientTransactionId=uid(5),caseId=uid(6),evidenceId=uid(7),requestId=uid(8);
const origin='https://pos.example.test';
const scope={origin,actorId,merchantId,storeId};
const pending={terminalId,clientTransactionId,caseId,evidenceId,requestId};
const session:PosSessionSnapshot={accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Owner'},context:{userId:actorId,merchants:[
    {id:merchantId,name:'M',role:'OWNER',stores:[{id:storeId,name:'S',code:'S'}]}]}};
const input={baseUrl:origin,session,merchantId,storeId};
const entry={requestId,evidenceId,ownRequest:true,state:'PENDING' as const,
  requestedAt:'2026-11-25T12:00:00Z',expiresAt:'2026-11-25T12:05:00Z',decidedAt:null};
const response={merchantId,storeId,terminalId,clientTransactionId,caseId,entry};
const original=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';jest.clearAllMocks();});
afterEach(()=>{AppState.currentState=original;jest.restoreAllMocks();});
function setup(){
  const client={context:jest.fn().mockResolvedValue(session.context),
    saleRecoveryReviewStatus:jest.fn().mockResolvedValue(response),
    submitSaleRecoveryReview:jest.fn()};
  const deps={clientForOrigin:jest.fn().mockReturnValue(client),
    read:jest.fn().mockResolvedValue(pending),isCurrent:jest.fn().mockReturnValue(true)};
  return {client,deps};
}
test('native read accepts only canonical exact scoped metadata',async()=>{
  const native=jest.fn().mockResolvedValue(pending);
  const read=createHoldReviewRead(()=>({pending:native}));
  await expect(read(scope)).resolves.toEqual(pending);
  expect(native).toHaveBeenCalledWith(origin,actorId,merchantId,storeId);
  for(const value of [undefined,true,{}, {...pending,requestId:'bad'}, {...pending,token:'secret'}]){
    native.mockResolvedValueOnce(value);
    await expect(read(scope)).rejects.toThrow();
  }
  await expect(createHoldReviewRead(()=>undefined)(scope)).rejects.toThrow();
  native.mockResolvedValueOnce(null);
  await expect(read(scope)).resolves.toBeNull();
});
test('fresh OWNER scope and local exact request precede GET; no POST',async()=>{
  const {client,deps}=setup();
  await expect(inspectPendingHoldReview(input,deps)).resolves.toEqual({kind:'FOUND',entry});
  expect(deps.read).toHaveBeenCalledWith(scope);
  expect(client.saleRecoveryReviewStatus).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,
    terminalId,clientTransactionId,caseId,requestId});
  expect(client.context).toHaveBeenCalledTimes(2);
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('empty local scope does not query status; foreign identity is denied before local read',async()=>{
  const {client,deps}=setup();
  deps.read.mockResolvedValueOnce(null);
  await expect(inspectPendingHoldReview(input,deps)).resolves.toEqual({kind:'EMPTY'});
  expect(client.saleRecoveryReviewStatus).not.toHaveBeenCalled();
  deps.read.mockClear();
  client.context.mockResolvedValue({...session.context,userId:terminalId});
  await expect(inspectPendingHoldReview(input,deps)).rejects.toThrow();
  expect(deps.read).not.toHaveBeenCalled();
});
test('404, wrong evidence, foreign scope and stale result fail closed',async()=>{
  const {client,deps}=setup();
  client.saleRecoveryReviewStatus.mockRejectedValueOnce(new Error('404'));
  await expect(inspectPendingHoldReview(input,deps)).rejects.toThrow();
  for(const value of [{...response,entry:{...entry,ownRequest:false}},
    {...response,entry:{...entry,evidenceId:caseId}},{...response,caseId:terminalId}]){
    client.saleRecoveryReviewStatus.mockResolvedValueOnce(value);
    await expect(inspectPendingHoldReview(input,deps)).rejects.toThrow();
  }
  client.saleRecoveryReviewStatus.mockImplementationOnce(async()=>{deps.isCurrent.mockReturnValue(false);return response;});
  await expect(inspectPendingHoldReview(input,deps)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('OWNER must explicitly inspect; manager cannot see recovery panel',async()=>{
  const {client}=setup();
  jest.mocked(createPosApiClient).mockReturnValue(client as unknown as ReturnType<typeof createPosApiClient>);
  jest.mocked(readPendingHoldReview).mockResolvedValue(pending);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const render=(snapshot:PosSessionSnapshot)=><HoldReviewRecoveryPanel palette={getPosPalette('light')}
    baseUrl={origin} session={snapshot} merchantId={merchantId} storeId={storeId}/>;
  await act(async()=>{renderer=ReactTestRenderer.create(render(session));});
  expect(readPendingHoldReview).not.toHaveBeenCalled();
  const button=renderer.root.findAllByProps({testID:'hold-recovery-inspect'}).find(n=>typeof n.props.onPress==='function')!;
  await act(async()=>{button.props.onPress();});
  expect(renderer.root.findAllByProps({testID:'hold-recovery-found'}).length).toBeGreaterThan(0);
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  const manager:PosSessionSnapshot={...session,context:{...session.context,merchants:[
    {...session.context.merchants[0],role:'MANAGER'}]}};
  await act(async()=>{renderer.update(render(manager));});
  expect(renderer.root.findAllByProps({testID:'hold-recovery-panel'})).toHaveLength(0);
  act(()=>renderer.unmount());
});


test('hold inspection requires active lifecycle and rejects retained handler after resume',async()=>{
  let emit!:(value:AppStateStatus)=>void;
  jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{emit=listener;return {remove:jest.fn()};});
  const {client}=setup();
  jest.mocked(createPosApiClient).mockReturnValue(client as unknown as ReturnType<typeof createPosApiClient>);
  jest.mocked(readPendingHoldReview).mockResolvedValue(pending);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<HoldReviewRecoveryPanel palette={getPosPalette('light')} {...input}/>);});
  const press=()=>renderer.root.findAllByProps({testID:'hold-recovery-inspect'}).find(n=>typeof n.props.onPress==='function')!.props.onPress as ()=>void;
  const stale=press();
  AppState.currentState='unknown';act(()=>stale());
  expect(readPendingHoldReview).not.toHaveBeenCalled();
  act(()=>emit('unknown'));
  act(()=>{AppState.currentState='active';emit('active');});
  act(()=>stale());expect(readPendingHoldReview).not.toHaveBeenCalled();
  const fresh=press();await act(async()=>{fresh();});
  expect(readPendingHoldReview).toHaveBeenCalledTimes(1);
  expect(renderer.root.findAllByProps({testID:'hold-recovery-found'}).length).toBeGreaterThan(0);
  act(()=>renderer.unmount());act(()=>fresh());
  expect(readPendingHoldReview).toHaveBeenCalledTimes(1);
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});

test('inspection retained callback cannot borrow a replaced bearer in same session object',async()=>{
  const actor={...session};
  const {client}=setup();
  jest.mocked(createPosApiClient).mockReturnValue(client as unknown as ReturnType<typeof createPosApiClient>);
  jest.mocked(readPendingHoldReview).mockResolvedValue(pending);
  const panel=()=> <HoldReviewRecoveryPanel palette={getPosPalette('light')} {...input} session={actor}/>;
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel());});
  const press=()=>renderer.root.findAllByProps({testID:'hold-recovery-inspect'}).find(n=>typeof n.props.onPress==='function')!.props.onPress as ()=>void;
  const stale=press();actor.accessToken='JWT_NEW';
  act(()=>stale());expect(readPendingHoldReview).not.toHaveBeenCalled();
  await act(async()=>{renderer.update(panel());});
  act(()=>stale());expect(readPendingHoldReview).not.toHaveBeenCalled();
  const fresh=press();await act(async()=>{fresh();});
  expect(readPendingHoldReview).toHaveBeenCalledTimes(1);
  expect(client.saleRecoveryReviewStatus).toHaveBeenCalledWith({terminalId,clientTransactionId,caseId,requestId,merchantId,storeId,accessToken:'JWT_NEW'});
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});
