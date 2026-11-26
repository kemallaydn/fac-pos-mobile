import React from 'react';
import {AppState,type AppStateStatus} from 'react-native';
import ReactTestRenderer,{act} from 'react-test-renderer';
import HoldReviewSubmissionPanel from '../src/features/recovery/HoldReviewSubmissionPanel';
import {getRuntimeHoldReviewJournal} from '../src/infrastructure/sqlite/RuntimeHoldReviewJournal';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import type {HoldPending} from '../src/features/recovery/createHoldReviewSubmission';
import type {HoldReviewPreview} from '../src/features/recovery/verifyHoldReviewPreview';
import {getPosPalette} from '../src/design-system/posTheme';

jest.mock('../src/infrastructure/sqlite/RuntimeHoldReviewJournal',()=>({getRuntimeHoldReviewJournal:jest.fn()}));
jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),createPosApiClient:jest.fn(),
}));
const uid=(n:number)=>'47b92363-b8a2-4cc3-8dc1-a27782a282'+String(n).padStart(2,'0');
const actorId=uid(1),merchantId=uid(2),storeId=uid(3),terminalId=uid(4),
  clientTransactionId=uid(5),caseId=uid(6),evidenceId=uid(7),requestId=uid(8);
const origin='https://pos.example.test';
const scope={merchantId,storeId,terminalId,clientTransactionId,caseId};
const record={terminalId,clientTransactionId,caseId,evidenceId,requestId};
const session:PosSessionSnapshot={accessToken:'test-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Owner'},context:{userId:actorId,merchants:[
    {id:merchantId,name:'M',role:'OWNER',stores:[{id:storeId,name:'S',code:'S'}]}]}};
const handoff={...scope,status:'OPEN' as const,reason:'PAYMENT_UNCERTAIN' as const,openedAt:'2026-11-25T11:00:00Z'};
const evidence={evidenceId,providerKind:'TMS' as const,observation:'RECORDED' as const,
  disposition:'HOLD' as const,observedAt:'2026-11-25T11:01:00Z',recordedAt:'2026-11-25T11:01:00Z'};
const preview:HoldReviewPreview={handoff,entry:evidence,page:0,limit:20};
const entry={requestId,evidenceId,ownRequest:true,state:'PENDING' as const,
  requestedAt:'2026-11-25T12:00:00Z',expiresAt:'2026-11-25T12:05:00Z',decidedAt:null};
const originalState=AppState.currentState;
let listeners:Array<(state:AppStateStatus)=>void>=[];
let renderers:ReactTestRenderer.ReactTestRenderer[]=[];
beforeEach(()=>{
  jest.clearAllMocks();listeners=[];renderers=[];AppState.currentState='active';
  jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{
    listeners.push(listener);return {remove:()=>{listeners=listeners.filter(row=>row!==listener);}};
  });
});
afterEach(()=>{
  act(()=>{for(const renderer of renderers)renderer.unmount();});
  jest.restoreAllMocks();AppState.currentState=originalState;
});
function setup(stored:HoldPending|null=null){
  const native={pending:jest.fn().mockImplementation(async()=>stored),
    prepare:jest.fn().mockImplementation(async()=>{stored=record;return record;}),
    observe:jest.fn().mockImplementation(async()=>{stored=null;return true;})};
  const client={context:jest.fn().mockResolvedValue(session.context),
    saleRecoveryReconciliation:jest.fn().mockResolvedValue(handoff),
    saleRecoveryEvidence:jest.fn().mockResolvedValue({...scope,page:0,hasNext:false,entries:[evidence]}),
    submitSaleRecoveryReview:jest.fn().mockResolvedValue({...scope,requestId,evidenceId,expiresAt:entry.expiresAt,duplicate:false}),
    saleRecoveryReviewStatus:jest.fn().mockResolvedValue({...scope,entry})};
  jest.mocked(getRuntimeHoldReviewJournal).mockReturnValue(native);
  jest.mocked(createPosApiClient).mockReturnValue(client as unknown as ReturnType<typeof createPosApiClient>);
  return {native,client};
}
const consumed=jest.fn();
function view(selected:HoldReviewPreview|null=preview,snapshot=session,baseUrl=origin){
  return <HoldReviewSubmissionPanel palette={getPosPalette('light')} baseUrl={baseUrl} session={snapshot}
    merchantId={merchantId} storeId={storeId} preview={selected} onPreviewConsumed={consumed}/>;
}
async function mount(selected:HoldReviewPreview|null=preview){
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(view(selected));});
  renderers.push(renderer);return renderer;
}
function press(renderer:ReactTestRenderer.ReactTestRenderer,id:string){
  renderer.root.findAllByProps({testID:id}).find(node=>typeof node.props.onPress==='function')!.props.onPress();
}
async function send(renderer:ReactTestRenderer.ReactTestRenderer){
  await act(async()=>{press(renderer,'hold-submission-confirm');});
  await act(async()=>{press(renderer,'hold-submission-send');});
}
function backgroundAndResume(){
  AppState.currentState='background';for(const listener of [...listeners])listener('background');
  AppState.currentState='active';for(const listener of [...listeners])listener('active');
}

test('explicit two-step confirmation persists before one POST; receipt needs separate GET observation',async()=>{
  const {native,client}=setup();const renderer=await mount();
  expect(client.context).not.toHaveBeenCalled();
  expect(native.pending).not.toHaveBeenCalled();
  await act(async()=>{press(renderer,'hold-submission-confirm');});
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  await act(async()=>{press(renderer,'hold-submission-send');press(renderer,'hold-submission-send');});
  expect(native.prepare).toHaveBeenCalledTimes(1);
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
  expect(native.prepare.mock.invocationCallOrder[0]).toBeLessThan(client.submitSaleRecoveryReview.mock.invocationCallOrder[0]);
  expect(native.observe).not.toHaveBeenCalled();
  expect(renderer.root.findAllByProps({testID:'hold-submission-sent'}).length).toBeGreaterThan(0);
  await act(async()=>{press(renderer,'hold-submission-recover');});
  expect(client.saleRecoveryReviewStatus).toHaveBeenCalledWith({...scope,accessToken:'test-token',requestId});
  expect(native.observe).toHaveBeenCalledWith(origin,actorId,merchantId,storeId,
    terminalId,clientTransactionId,caseId,evidenceId,requestId);
  expect(renderer.root.findAllByProps({testID:'hold-submission-observed'}).length).toBeGreaterThan(0);
});

test('cancel and changed selection invalidate final confirmation without preparing a request',async()=>{
  const {native,client}=setup();const renderer=await mount();
  await act(async()=>{press(renderer,'hold-submission-confirm');});
  const staleSend=renderer.root.findAllByProps({testID:'hold-submission-send'}).find(node=>typeof node.props.onPress==='function')!.props.onPress;
  await act(async()=>{press(renderer,'hold-submission-cancel');staleSend();});
  await act(async()=>{press(renderer,'hold-submission-confirm');});
  await act(async()=>{renderer.update(view({...preview,entry:{...evidence,evidenceId:uid(9)}}));});
  await act(async()=>{staleSend();});
  expect(native.prepare).not.toHaveBeenCalled();expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});

test('lost POST response and remount recover the durable request with GET only',async()=>{
  const {native,client}=setup();client.submitSaleRecoveryReview.mockRejectedValueOnce(new Error('timeout'));
  const renderer=await mount();await send(renderer);
  expect(renderer.root.findAllByProps({testID:'hold-submission-blocked'}).length).toBeGreaterThan(0);
  act(()=>renderer.unmount());renderers=renderers.filter(item=>item!==renderer);
  const restarted=await mount(null);
  expect(client.saleRecoveryReviewStatus).not.toHaveBeenCalled();
  await act(async()=>{press(restarted,'hold-submission-recover');});
  expect(native.prepare).toHaveBeenCalledTimes(1);expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
  expect(native.observe).toHaveBeenCalledTimes(1);
});

test('foreground transition during durable preparation forbids late POST even after resume',async()=>{
  const {native,client}=setup();const renderer=await mount();
  native.prepare.mockImplementationOnce(async()=>{backgroundAndResume();return record;});
  await send(renderer);
  expect(native.prepare).toHaveBeenCalledTimes(1);expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  expect(renderer.root.findAllByProps({testID:'hold-submission-sent'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID:'hold-submission-blocked'}).length).toBeGreaterThan(0);
});

test('origin or session switch during verification cannot create or submit under the old scope',async()=>{
  const {native,client}=setup();const renderer=await mount();
  let resolve!: (value:PosSessionSnapshot['context'])=>void;
  client.context.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
  await act(async()=>{press(renderer,'hold-submission-confirm');});
  await act(async()=>{press(renderer,'hold-submission-send');});
  await act(async()=>{renderer.update(view(preview,{...session,accessToken:'replacement-token'},'https://other.example.test'));});
  await act(async()=>{resolve(session.context);});
  expect(native.prepare).not.toHaveBeenCalled();expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  expect(consumed).not.toHaveBeenCalled();
});

test('changed immutable evidence between preview and final send cannot reach durable preparation',async()=>{
  const {native,client}=setup();const renderer=await mount();
  client.saleRecoveryEvidence.mockResolvedValueOnce({...scope,page:0,hasNext:false,
    entries:[{...evidence,observedAt:'2026-11-25T11:02:00Z'}]});
  await send(renderer);
  expect(native.prepare).not.toHaveBeenCalled();expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  expect(consumed).toHaveBeenCalledWith(preview);
});

test('foreign GET observation and missing server request leave native obligation intact',async()=>{
  const {native,client}=setup(record);const renderer=await mount(null);
  client.saleRecoveryReviewStatus.mockResolvedValueOnce({...scope,entry:{...entry,ownRequest:false}});
  await act(async()=>{press(renderer,'hold-submission-recover');});
  client.saleRecoveryReviewStatus.mockRejectedValueOnce(new Error('404'));
  await act(async()=>{press(renderer,'hold-submission-recover');});
  expect(native.observe).not.toHaveBeenCalled();expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  expect(renderer.root.findAllByProps({testID:'hold-submission-blocked'}).length).toBeGreaterThan(0);
});

test('missing opt-in module, manager, expired session and background cannot submit',async()=>{
  const {native,client}=setup();jest.mocked(getRuntimeHoldReviewJournal).mockReturnValue(undefined);
  const renderer=await mount();
  expect(renderer.root.findAllByProps({testID:'hold-submission-panel'})).toHaveLength(0);
  jest.mocked(getRuntimeHoldReviewJournal).mockReturnValue(native);
  const manager:PosSessionSnapshot={...session,context:{...session.context,
    merchants:[{...session.context.merchants[0],role:'MANAGER'}]}};
  await act(async()=>{renderer.update(view(preview,manager));});
  expect(renderer.root.findAllByProps({testID:'hold-submission-panel'})).toHaveLength(0);
  await act(async()=>{renderer.update(view(preview,{...session,accessTokenExpiresAt:'2000-01-01T00:00:00Z'}));});
  expect(renderer.root.findAllByProps({testID:'hold-submission-panel'})).toHaveLength(0);
  await act(async()=>{renderer.update(view());AppState.currentState='background';});
  await act(async()=>{press(renderer,'hold-submission-confirm');press(renderer,'hold-submission-recover');});
  expect(native.prepare).not.toHaveBeenCalled();expect(client.context).not.toHaveBeenCalled();
});
