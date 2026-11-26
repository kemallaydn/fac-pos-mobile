import {createHoldReviewSubmission} from '../src/features/recovery/createHoldReviewSubmission';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const uid=(n:number)=>'47b92363-b8a2-4cc3-8dc1-a27782a282'+String(n).padStart(2,'0');
const actorId=uid(1),merchantId=uid(2),storeId=uid(3),terminalId=uid(4),
  clientTransactionId=uid(5),caseId=uid(6),evidenceId=uid(7),requestId=uid(8);
const origin='https://pos.example.test';
const target={terminalId,clientTransactionId,caseId,evidenceId};
const scope={origin,actorId,merchantId,storeId};
const pending={...target,requestId};
const session:PosSessionSnapshot={accessToken:'test-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Owner'},context:{userId:actorId,merchants:[
    {id:merchantId,name:'Merchant',role:'OWNER',stores:[{id:storeId,name:'Store',code:'S'}]}]}};
const input={baseUrl:origin,session,merchantId,storeId};
const query={accessToken:session.accessToken,merchantId,storeId,terminalId,clientTransactionId,caseId};
const handoff={merchantId,storeId,terminalId,clientTransactionId,caseId,status:'OPEN' as const,
  reason:'PAYMENT_UNCERTAIN' as const,openedAt:'2026-11-25T11:00:00Z'};
const evidenceEntry={evidenceId,disposition:'HOLD' as const,providerKind:'TMS' as const,
  observation:'RECORDED' as const,observedAt:'2026-11-25T11:01:00Z',recordedAt:'2026-11-25T11:01:00Z'};
const preview={handoff,entry:evidenceEntry,page:0,limit:20};
const submit={...input,preview,confirmed:true};
const entry={requestId,evidenceId,ownRequest:true,state:'PENDING' as const,
  requestedAt:'2026-11-25T12:00:00Z',expiresAt:'2026-11-25T12:05:00Z',decidedAt:null};
function setup(){
  let stored:typeof pending|null=null;
  const client={context:jest.fn().mockResolvedValue(session.context),
    saleRecoveryReconciliation:jest.fn().mockResolvedValue(handoff),
    saleRecoveryEvidence:jest.fn().mockResolvedValue({...query,page:0,hasNext:false,entries:[evidenceEntry]}),
    submitSaleRecoveryReview:jest.fn().mockResolvedValue({...query,evidenceId,requestId,
      expiresAt:entry.expiresAt,duplicate:false}),
    saleRecoveryReviewStatus:jest.fn().mockResolvedValue({...query,entry})};
  const journal={pending:jest.fn().mockImplementation(async()=>stored),
    prepare:jest.fn().mockImplementation(async()=>{stored=pending;return stored;}),
    observe:jest.fn().mockImplementation(async()=>{stored=null;})};
  const deps={clientForOrigin:jest.fn().mockReturnValue(client),journal,isCurrent:jest.fn().mockReturnValue(true)};
  return {client,journal,deps,coordinator:createHoldReviewSubmission(deps)};
}
test('fresh owner, open case, evidence and durable readback precede single POST; receipt stays blocked',async()=>{
  const {client,journal,coordinator}=setup();
  await coordinator.submit(submit);
  expect(journal.prepare).toHaveBeenCalledWith(scope,target);
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledWith({...query,evidenceId,requestId});
  expect(journal.prepare.mock.invocationCallOrder[0]).toBeLessThan(journal.pending.mock.invocationCallOrder[2]);
  expect(journal.pending.mock.invocationCallOrder[2]).toBeLessThan(client.submitSaleRecoveryReview.mock.invocationCallOrder[0]);
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
  await expect(coordinator.submit(submit)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
  await expect(coordinator.recover(input)).resolves.toEqual(entry);
  expect(client.saleRecoveryReviewStatus).toHaveBeenCalledWith({...query,requestId});
  expect(journal.observe).toHaveBeenCalledWith(scope,pending);
  expect(coordinator.isBlocked()).toBe(false);
});
test('lost POST response survives recreation; recovery GET never POSTs again',async()=>{
  const {client,journal,deps,coordinator}=setup();
  client.submitSaleRecoveryReview.mockRejectedValue(new Error('timeout'));
  await expect(coordinator.submit(submit)).rejects.toThrow();
  const restarted=createHoldReviewSubmission(deps);
  await expect(restarted.submit(submit)).rejects.toThrow();
  await expect(restarted.recover(input)).resolves.toEqual(entry);
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
  expect(journal.observe).toHaveBeenCalledTimes(1);
});
test('foreign owner context, unconfirmed selection and missing evidence cannot write',async()=>{
  const {client,journal,coordinator}=setup();
  await expect(coordinator.submit({...submit,confirmed:false})).rejects.toThrow();
  client.context.mockResolvedValue({...session.context,userId:terminalId});
  await expect(coordinator.submit(submit)).rejects.toThrow();
  client.context.mockResolvedValue(session.context);
  client.saleRecoveryEvidence.mockResolvedValue({entries:[]});
  await expect(coordinator.submit(submit)).rejects.toThrow();
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('concurrent submission and lost write response fail closed',async()=>{
  const {client,journal,coordinator}=setup();
  journal.prepare.mockRejectedValue(new Error('lost write'));
  const first=coordinator.submit(submit);
  await expect(coordinator.submit(submit)).rejects.toThrow();
  await expect(first).rejects.toThrow();
  expect(coordinator.isBlocked()).toBe(true);
  await expect(coordinator.recover(input)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('stale session after durable preparation never dispatches',async()=>{
  const {client,journal,deps,coordinator}=setup();
  journal.prepare.mockImplementation(async()=>{deps.isCurrent.mockReturnValue(false);return pending;});
  await expect(coordinator.submit(submit)).rejects.toThrow();
  expect(coordinator.isBlocked()).toBe(true);
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('readback mismatch never sends the wrong request',async()=>{
  const {client,journal,coordinator}=setup();
  journal.pending.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce({...pending,requestId:uid(9)});
  await expect(coordinator.submit(submit)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('404, foreign request and evidence mismatch never observe or retry',async()=>{
  const {client,journal,coordinator}=setup();
  await coordinator.submit(submit);
  client.saleRecoveryReviewStatus.mockRejectedValueOnce(new Error('404'));
  await expect(coordinator.recover(input)).rejects.toThrow();
  for(const changed of [{ownRequest:false},{requestId:uid(9)},{evidenceId:uid(9)}]){
    client.saleRecoveryReviewStatus.mockResolvedValueOnce({entry:{...entry,...changed}});
    await expect(coordinator.recover(input)).rejects.toThrow();
  }
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
});
test('empty journal on restart is read-only and expired session cannot access it',async()=>{
  const {client,journal,coordinator}=setup();
  await expect(coordinator.recover({...input,session:{...session,accessTokenExpiresAt:'2000-01-01T00:00:00Z'}})).rejects.toThrow();
  expect(journal.pending).not.toHaveBeenCalled();
  await expect(coordinator.recover(input)).resolves.toBeNull();
  expect(client.saleRecoveryReviewStatus).not.toHaveBeenCalled();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});

test('blocked coordinator cannot switch origins and clear the original obligation',async()=>{
  const {client,journal,coordinator}=setup();
  await coordinator.submit(submit);
  await expect(coordinator.recover({...input,baseUrl:'https://other.example.test'})).rejects.toThrow();
  expect(client.saleRecoveryReviewStatus).not.toHaveBeenCalled();
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
});

test('final submission rechecks the immutable evidence and case selected by the owner',async()=>{
  const {client,journal,coordinator}=setup();
  for(const change of [{observation:'REJECTED'},{providerKind:'ACQUIRER'},
    {observedAt:'2026-11-25T11:02:00Z'},{recordedAt:'2026-11-25T11:02:00Z'}]){
    client.saleRecoveryEvidence.mockResolvedValueOnce({...query,page:0,hasNext:false,
      entries:[{...evidenceEntry,...change}]});
    await expect(coordinator.submit(submit)).rejects.toThrow();
  }
  client.saleRecoveryReconciliation.mockResolvedValueOnce({...handoff,openedAt:'2026-11-25T11:01:00Z'});
  await expect(coordinator.submit(submit)).rejects.toThrow();
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});

test('mutating a caller preview during an await cannot change the confirmed metadata',async()=>{
  const {client,journal,coordinator}=setup();
  const selected={...preview,entry:{...evidenceEntry}};
  client.context.mockImplementationOnce(async()=>{
    selected.entry.recordedAt='2026-11-25T11:03:00Z';
    return session.context;
  });
  client.saleRecoveryEvidence.mockResolvedValue({...query,page:0,hasNext:false,
    entries:[{...evidenceEntry,recordedAt:'2026-11-25T11:03:00Z'}]});
  await expect(coordinator.submit({...submit,preview:selected})).rejects.toThrow();
  expect(journal.prepare).not.toHaveBeenCalled();
});

