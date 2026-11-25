import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import SaleRecoveryQueryPanel from '../src/features/recovery/SaleRecoveryQueryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),createPosApiClient:jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const clientTransactionId='47b92363-b8a2-4cc3-8dc1-a27782a282c2';
const userId=terminalId;
const session:PosSessionSnapshot={accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Operator'},context:{userId,merchants:[{id:merchantId,name:'Merchant',
    role:'OWNER',stores:[{id:storeId,name:'Store',code:'S'}]}]}};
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

test('review history requires owner and explicit open case; stale response cannot restore cleared scope',async()=>{
  for(const role of ['OWNER','MANAGER'] as const){
    const snapshot:PosSessionSnapshot={...session,context:{...session.context,
      merchants:[{...session.context.merchants[0],role}]}};
    const scope={merchantId,storeId,terminalId,clientTransactionId,caseId:userId};
    const query=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,quoteBound:true,
      tenderJournalPresent:false,lifecycleJournalPresent:false,localCancellationRecorded:false,openReconciliation:true});
    const handoff=jest.fn().mockResolvedValue({...scope,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T12:00:00Z'});
    const firstPage={...scope,page:0,hasNext:true,entries:[{
      requestId:'47b92363-b8a2-4cc3-8dc1-a27782a282c5',evidenceId:userId,ownRequest:false,
      requestedAt:'2026-11-24T12:00:00Z',expiresAt:'2026-11-24T12:05:00Z',
      state:'HOLD_APPROVED',decidedAt:'2026-11-24T12:00:01Z'}]};
    let finish!: (value:unknown)=>void;
    const nextPage=new Promise(resolve=>{finish=resolve;});
    const history=jest.fn().mockResolvedValueOnce(firstPage).mockReturnValueOnce(nextPage);
    jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query,saleRecoveryReconciliation:handoff,
      saleRecoveryReviewRequests:history} as unknown as ReturnType<typeof createPosApiClient>);
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    await act(async()=>{renderer=ReactTestRenderer.create(panel(snapshot));});
    const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
    expect(renderer.root.findAllByProps({testID:'sale-recovery-reviews-query'})).toHaveLength(0);
    act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
    act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
    act(()=>node('sale-recovery-confirm','onPress').props.onPress());
    await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
    await act(async()=>{node('sale-recovery-case-query','onPress').props.onPress();});
    expect(history).not.toHaveBeenCalled();
    if(role==='OWNER'){
      await act(async()=>{node('sale-recovery-reviews-query','onPress').props.onPress();});
      expect(history).toHaveBeenCalledWith({accessToken:'jwt-test',...scope,page:0,limit:20});
      expect(renderer.root.findAllByProps({testID:'sale-recovery-reviews-result'}).length).toBeGreaterThan(0);
      act(()=>node('sale-recovery-reviews-next','onPress').props.onPress());
      expect(history).toHaveBeenLastCalledWith({accessToken:'jwt-test',...scope,page:1,limit:20});
      act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(''));
      await act(async()=>{finish({...firstPage,page:1,hasNext:false});});
      expect(renderer.root.findAllByProps({testID:'sale-recovery-reviews-result'})).toHaveLength(0);
    }else{
      expect(renderer.root.findAllByProps({testID:'sale-recovery-reviews-query'})).toHaveLength(0);
    }
    act(()=>renderer.unmount());
  }
});

test('exact review refresh hides failed status and restores only verified matching request',async()=>{
  const scope={merchantId,storeId,terminalId,clientTransactionId,caseId:userId};
  const entry={requestId:'47b92363-b8a2-4cc3-8dc1-a27782a282c5',evidenceId:userId,ownRequest:false,
    requestedAt:'2026-11-24T12:00:00Z',expiresAt:'2026-11-24T12:05:00Z',state:'PENDING',decidedAt:null};
  const query=jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,quoteBound:true,
    tenderJournalPresent:false,lifecycleJournalPresent:false,localCancellationRecorded:false,openReconciliation:true});
  const handoff=jest.fn().mockResolvedValue({...scope,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T12:00:00Z'});
  const history=jest.fn().mockResolvedValue({...scope,page:0,hasNext:false,entries:[entry]});
  const refresh=jest.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({...scope,
    entry:{...entry,state:'HOLD_APPROVED',decidedAt:'2026-11-24T12:01:00Z'}});
  jest.mocked(createPosApiClient).mockReturnValue({saleRecoveryStatus:query,saleRecoveryReconciliation:handoff,
    saleRecoveryReviewRequests:history,saleRecoveryReviewRequestStatus:refresh} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(panel(session));});
  const node=(id:string,method:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props[method]==='function')!;
  act(()=>node('sale-recovery-terminal','onChangeText').props.onChangeText(terminalId));
  act(()=>node('sale-recovery-transaction','onChangeText').props.onChangeText(clientTransactionId));
  act(()=>node('sale-recovery-confirm','onPress').props.onPress());
  await act(async()=>{node('sale-recovery-query','onPress').props.onPress();});
  await act(async()=>{node('sale-recovery-case-query','onPress').props.onPress();});
  await act(async()=>{node('sale-recovery-reviews-query','onPress').props.onPress();});
  const refreshId='sale-recovery-review-refresh-'+entry.requestId;
  await act(async()=>{node(refreshId,'onPress').props.onPress();});
  expect(refresh).toHaveBeenCalledWith({accessToken:'jwt-test',...scope,requestId:entry.requestId});
  expect(JSON.stringify(renderer.toJSON())).toContain('Güncel durum doğrulanmadı');
  await act(async()=>{node(refreshId,'onPress').props.onPress();});
  expect(JSON.stringify(renderer.toJSON())).toContain('Blokajın sürmesi onaylandı');
  expect(JSON.stringify(renderer.toJSON())).not.toContain('Güncel durum doğrulanmadı');
  act(()=>renderer.unmount());
});
