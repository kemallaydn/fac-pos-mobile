import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import SaleRecoveryQueryPanel from '../src/features/recovery/SaleRecoveryQueryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import {readPendingHoldReview} from '../src/infrastructure/sqlite/HoldReviewRead';
import {AppState,type AppStateStatus} from 'react-native';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),createPosApiClient:jest.fn(),
}));
jest.mock('../src/infrastructure/sqlite/HoldReviewRead',()=>({readPendingHoldReview:jest.fn()}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const clientTransactionId='47b92363-b8a2-4cc3-8dc1-a27782a282c2';
const userId=terminalId;
const session:PosSessionSnapshot={accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Operator'},context:{userId,merchants:[{id:merchantId,name:'Merchant',
    role:'OWNER',stores:[{id:storeId,name:'Store',code:'S'}]}]}};
const originalState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';jest.clearAllMocks();});
afterEach(()=>{AppState.currentState=originalState;jest.restoreAllMocks();});
function panel(snapshot:PosSessionSnapshot) {
  return <SaleRecoveryQueryPanel palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={snapshot} merchantId={merchantId} storeId={storeId}/>;
}
test('requires explicit verified server identifiers and confirmation before GET',async()=>{
  const query=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,quoteBound:true,
    tenderJournalPresent:false,lifecycleJournalPresent:false,localCancellationRecorded:false,openReconciliation:true});
  jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel(session));});
  const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
  expect(query).not.toHaveBeenCalled();
  act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
  expect(renderer.root.findAllByProps({testID:'sale-recovery-query'})).toHaveLength(0);
  act(()=>node('sale-recovery-confirm','onPress').props.onPress());
  await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
  expect(query).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,terminalId,clientTransactionId});
  expect(renderer.root.findAllByProps({testID:'sale-recovery-result'}).length).toBeGreaterThan(0);
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(''));
  expect(renderer.root.findAllByProps({testID:'sale-recovery-result'})).toHaveLength(0);
  expect(query).toHaveBeenCalledTimes(1);
  act(()=>renderer.unmount());
});
test('cashier cannot query sale recovery metadata',async()=>{
  const cashier:PosSessionSnapshot={...session,context:{...session.context,merchants:[
    {...session.context.merchants[0],role:'CASHIER'}]}};
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel(cashier));});
  expect(renderer.root.findAllByProps({testID:'sale-recovery-query-panel'})).toHaveLength(0);
  act(()=>renderer.unmount());
});

test('explicit handoff uses verified result IDs, then clears on input edit',async()=>{
  const query=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,quoteBound:true,
    tenderJournalPresent:false,lifecycleJournalPresent:false,localCancellationRecorded:false,openReconciliation:true});
  const handoff=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,
    caseId:userId,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T12:00:00Z'});
  jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query,saleRecoveryReconciliation:handoff} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel(session));});
  const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
  act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
  act(()=>node('sale-recovery-confirm','onPress').props.onPress());
  await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
  expect(handoff).not.toHaveBeenCalled();
  await act(async()=>{node('sale-recovery-case-query','onPress').props.onPress();});
  expect(handoff).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,terminalId,clientTransactionId});
  expect(renderer.root.findAllByProps({testID:'sale-recovery-case-result'}).length).toBeGreaterThan(0);
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(''));
  expect(renderer.root.findAllByProps({testID:'sale-recovery-case-result'})).toHaveLength(0);
  expect(handoff).toHaveBeenCalledTimes(1);
  act(()=>renderer.unmount());
});

test('only owner can explicitly inspect evidence and input changes clear it',async()=>{
  for(const role of ['OWNER','MANAGER'] as const){
    const snapshot:PosSessionSnapshot={...session,context:{...session.context,
      merchants:[{...session.context.merchants[0],role}]}};
    const query=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,quoteBound:true,
      tenderJournalPresent:false,lifecycleJournalPresent:false,localCancellationRecorded:false,openReconciliation:true});
    const handoff=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,
      caseId:userId,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T12:00:00Z'});
    const history=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,
      caseId:userId,page:0,hasNext:false,entries:[]});
    jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query,saleRecoveryReconciliation:handoff,
      saleRecoveryEvidence:history} as unknown as ReturnType<typeof createPosApiClient>);
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    await act(async()=>{renderer=ReactTestRenderer.create(panel(snapshot));});
    const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
    act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
    act(()=>node('sale-recovery-confirm','onPress').props.onPress());
    await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
    await act(async()=>{node('sale-recovery-case-query','onPress').props.onPress();});
    expect(history).not.toHaveBeenCalled();
    if(role==='OWNER'){
      await act(async()=>{node('sale-recovery-evidence-query','onPress').props.onPress();});
      expect(history).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,terminalId,clientTransactionId,
        caseId:userId,page:0,limit:20});
      expect(renderer.root.findAllByProps({testID:'sale-recovery-evidence-result'}).length).toBeGreaterThan(0);
      act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(''));
      expect(renderer.root.findAllByProps({testID:'sale-recovery-evidence-result'})).toHaveLength(0);
    }else{
      expect(renderer.root.findAllByProps({testID:'sale-recovery-evidence-query'})).toHaveLength(0);
    }
    act(()=>renderer.unmount());
  }
});

test('owner explicitly loads scoped review history and exact status; manager cannot; edits clear results',async()=>{
  for(const role of ['OWNER','MANAGER'] as const){
    const snapshot:PosSessionSnapshot={...session,context:{...session.context,
      merchants:[{...session.context.merchants[0],role}]}};
    const scope={merchantId,storeId,terminalId,clientTransactionId,caseId:userId};
    const entry={requestId:merchantId,evidenceId:storeId,ownRequest:true,
      requestedAt:'2026-11-24T12:00:00Z',expiresAt:'2026-11-24T12:05:00Z',state:'PENDING',decidedAt:null};
    const query=jest.fn().mockResolvedValue({...scope,openReconciliation:true});
    const handoff=jest.fn().mockResolvedValue({...scope,reason:'PAYMENT_UNCERTAIN',status:'OPEN',
      openedAt:'2026-11-24T12:00:00Z'});
    const history=jest.fn().mockResolvedValue({...scope,page:0,hasNext:false,entries:[entry]});
    const status=jest.fn().mockResolvedValue({...scope,entry:{...entry,state:'HOLD_APPROVED',decidedAt:'2026-11-24T12:01:00Z'}});
    jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query,saleRecoveryReconciliation:handoff,
      saleRecoveryReviewRequests:history,saleRecoveryReviewStatus:status} as unknown as ReturnType<typeof createPosApiClient>);
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    await act(async()=>{renderer=ReactTestRenderer.create(panel(snapshot));});
    const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
    act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
    act(()=>node('sale-recovery-confirm','onPress').props.onPress());
    await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
    await act(async()=>{node('sale-recovery-case-query','onPress').props.onPress();});
    expect(history).not.toHaveBeenCalled();
    expect(status).not.toHaveBeenCalled();
    if(role==='OWNER'){
      await act(async()=>{node('sale-recovery-review-query','onPress').props.onPress();});
      expect(history).toHaveBeenCalledWith({...scope,accessToken:'jwt-test',page:0,limit:20});
      expect(status).not.toHaveBeenCalled();
      await act(async()=>{node('sale-recovery-review-status-'+entry.requestId,'onPress').props.onPress();});
      expect(status).toHaveBeenCalledWith({...scope,accessToken:'jwt-test',requestId:entry.requestId});
      expect(renderer.root.findAllByProps({testID:'sale-recovery-review-status-result'}).length).toBeGreaterThan(0);
      act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(''));
      expect(renderer.root.findAllByProps({testID:'sale-recovery-review-result'})).toHaveLength(0);
    }else{
      expect(renderer.root.findAllByProps({testID:'sale-recovery-review-query'})).toHaveLength(0);
    }
    act(()=>renderer.unmount());
  }
});

test('OWNER chooses evidence and explicitly verifies preview without submission; input edits remove it',async()=>{
  const previous=AppState.currentState;
  AppState.currentState='active';
  const scope={merchantId,storeId,terminalId,clientTransactionId,caseId:userId};
  const entry={evidenceId:storeId,providerKind:'TMS',observation:'RECORDED',disposition:'HOLD',
    observedAt:'2026-11-24T12:01:00Z',recordedAt:'2026-11-24T12:01:00Z'};
  const query=jest.fn().mockResolvedValue({...scope,openReconciliation:true});
  const handoff=jest.fn().mockResolvedValue({...scope,reason:'PAYMENT_UNCERTAIN',status:'OPEN',
    openedAt:'2026-11-24T12:00:00Z'});
  const history=jest.fn().mockResolvedValue({...scope,page:0,hasNext:false,entries:[entry]});
  const submit=jest.fn();
  const context=jest.fn().mockResolvedValue(session.context);
  jest.mocked(readPendingHoldReview).mockResolvedValue(null);
  jest.mocked(createPosApiClient).mockReturnValue({context,saleRecoveryStatus:query,saleRecoveryReconciliation:handoff,
    saleRecoveryEvidence:history,submitSaleRecoveryReview:submit} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  try{
    await act(async()=>{renderer=ReactTestRenderer.create(panel(session));});
    const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
    act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
    act(()=>node('sale-recovery-confirm','onPress').props.onPress());
    await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
    await act(async()=>{node('sale-recovery-case-query','onPress').props.onPress();});
    await act(async()=>{node('sale-recovery-evidence-query','onPress').props.onPress();});
    act(()=>node('hold-preview-select-'+entry.evidenceId,'onPress').props.onPress());
    expect(context).not.toHaveBeenCalled();
    await act(async()=>{node('hold-preview-verify','onPress').props.onPress();});
    expect(renderer.root.findAllByProps({testID:'hold-preview-verified'}).length).toBeGreaterThan(0);
    expect(submit).not.toHaveBeenCalled();
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(''));
    expect(renderer.root.findAllByProps({testID:'hold-request-preview'})).toHaveLength(0);
  }finally{
    if(renderer)act(()=>renderer.unmount());
    AppState.currentState=previous;
  }
});


test('unknown lifecycle cannot admit retained read or publish late status, resume retires old handlers',async()=>{
  const listeners=new Set<(state:AppStateStatus)=>void>();
  jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{listeners.add(listener);return {remove:()=>{listeners.delete(listener);}};});
  let complete!:(value:unknown)=>void;
  const pending=new Promise(resolve=>{complete=resolve;});
  const query=jest.fn().mockReturnValueOnce(pending).mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,openReconciliation:false});
  jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel(session));});
  const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
  const prepare=()=>{
    act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
    act(()=>node('sale-recovery-confirm','onPress').props.onPress());
    return node('sale-recovery-query','onPress').props.onPress as ()=>void;
  };
  const stale=prepare();
  AppState.currentState='unknown';act(()=>stale());
  expect(query).not.toHaveBeenCalled();
  AppState.currentState='active';act(()=>stale());
  expect(query).toHaveBeenCalledTimes(1);
  AppState.currentState='unknown';
  await act(async()=>{complete({merchantId,storeId,terminalId,clientTransactionId,openReconciliation:true});await pending;});
  expect(renderer.root.findAllByProps({testID:'sale-recovery-result'})).toHaveLength(0);
  act(()=>{for(const listener of [...listeners])listener('unknown');});
  act(()=>{AppState.currentState='active';for(const listener of [...listeners])listener('active');});
  act(()=>stale());expect(query).toHaveBeenCalledTimes(1);
  const fresh=prepare();await act(async()=>{fresh();});
  expect(query).toHaveBeenCalledTimes(2);
  expect(renderer.root.findAllByProps({testID:'sale-recovery-result'}).length).toBeGreaterThan(0);
  act(()=>renderer.unmount());act(()=>fresh());expect(query).toHaveBeenCalledTimes(2);
});

test('confirmed query cannot be replayed after edited identifiers or same-object bearer change',async()=>{
  const actor={...session};
  const result={merchantId,storeId,terminalId,clientTransactionId,openReconciliation:true};
  const query=jest.fn().mockResolvedValue(result);
  const handoff=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query,saleRecoveryReconciliation:handoff} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel(actor));});
  const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
  const prepare=()=>{
    act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
    act(()=>node('sale-recovery-confirm','onPress').props.onPress());
    return node('sale-recovery-query','onPress').props.onPress as ()=>void;
  };
  const stale=prepare();
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(storeId));
  act(()=>stale());expect(query).not.toHaveBeenCalled();
  const beforeScope=prepare();actor.accessToken='JWT_NEW';
  act(()=>beforeScope());expect(query).not.toHaveBeenCalled();
  await act(async()=>{renderer.update(panel(actor));});
  expect(renderer.root.findAllByProps({testID:'sale-recovery-query'})).toHaveLength(0);
  const fresh=prepare();await act(async()=>{fresh();});
  expect(query).toHaveBeenCalledWith({accessToken:'JWT_NEW',merchantId,storeId,terminalId,clientTransactionId});
  const oldCase=node('sale-recovery-case-query','onPress').props.onPress as ()=>void;
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(storeId));
  act(()=>oldCase());expect(handoff).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});
