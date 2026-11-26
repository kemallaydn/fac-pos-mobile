import {createHoldReviewJournal} from '../src/infrastructure/sqlite/HoldReviewJournal';
import {createNativeHoldReviewSubmission} from '../src/features/recovery/createNativeHoldReviewSubmission';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const uid=(n:number)=>'47b92363-b8a2-4cc3-8dc1-a27782a282'+String(n).padStart(2,'0');
const actorId=uid(1),merchantId=uid(2),storeId=uid(3),terminalId=uid(4),
  clientTransactionId=uid(5),caseId=uid(6),evidenceId=uid(7),requestId=uid(8);
const origin='https://pos.example.test';
const scope={origin,actorId,merchantId,storeId};
const target={terminalId,clientTransactionId,caseId,evidenceId};
const record={...target,requestId};
const scopeArgs=[origin,actorId,merchantId,storeId];
const targetArgs=[terminalId,clientTransactionId,caseId,evidenceId];
const session:PosSessionSnapshot={accessToken:'test-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Owner'},context:{userId:actorId,merchants:[
    {id:merchantId,name:'M',role:'OWNER',stores:[{id:storeId,name:'S',code:'S'}]}]}};
const input={baseUrl:origin,session,merchantId,storeId};
const q={merchantId,storeId,terminalId,clientTransactionId,caseId};
const handoff={merchantId,storeId,terminalId,clientTransactionId,caseId,status:'OPEN' as const,
  reason:'PAYMENT_UNCERTAIN' as const,openedAt:'2026-11-25T11:00:00Z'};
const evidenceEntry={evidenceId,disposition:'HOLD' as const,providerKind:'TMS' as const,
  observation:'RECORDED' as const,observedAt:'2026-11-25T11:01:00Z',recordedAt:'2026-11-25T11:01:00Z'};
const preview={handoff,entry:evidenceEntry,page:0,limit:20};
const submit={...input,preview,confirmed:true};
const entry={requestId,evidenceId,ownRequest:true,state:'PENDING' as const,
  requestedAt:'2026-11-25T12:00:00Z',expiresAt:'2026-11-25T12:05:00Z',decidedAt:null};
function setup(){
  let stored:typeof record|null=null;
  const native={pending:jest.fn().mockImplementation(async()=>stored),
    prepare:jest.fn().mockImplementation(async()=>{stored=record;return record;}),
    observe:jest.fn().mockImplementation(async()=>{stored=null;return true;})};
  const client={context:jest.fn().mockResolvedValue(session.context),
    saleRecoveryReconciliation:jest.fn().mockResolvedValue(handoff),
    saleRecoveryEvidence:jest.fn().mockResolvedValue({...q,page:0,hasNext:false,entries:[evidenceEntry]}),
    submitSaleRecoveryReview:jest.fn().mockResolvedValue({...q,requestId,evidenceId,expiresAt:entry.expiresAt,duplicate:false}),
    saleRecoveryReviewStatus:jest.fn().mockResolvedValue({...q,entry})};
  const deps={getNative:jest.fn().mockReturnValue(native),clientForOrigin:jest.fn().mockReturnValue(client),
    isCurrent:jest.fn().mockReturnValue(true)};
  return {native,client,deps,journal:createHoldReviewJournal(deps.getNative)};
}
test('strict native journal port round trip preserves exact canonical scope and target',async()=>{
  const {native,journal}=setup();
  await expect(journal.pending(scope)).resolves.toBeNull();
  await expect(journal.prepare(scope,target)).resolves.toEqual(record);
  expect(native.prepare).toHaveBeenCalledWith(...scopeArgs,...targetArgs);
  await expect(journal.pending(scope)).resolves.toEqual(record);
  await expect(journal.observe(scope,record)).resolves.toBeUndefined();
  expect(native.observe).toHaveBeenCalledWith(...scopeArgs,...targetArgs,requestId);
});
test('unregistered or incomplete native module is unavailable, not empty',async()=>{
  await expect(createHoldReviewJournal(()=>undefined).pending(scope)).rejects.toThrow();
  const {native,journal}=setup();
  native.pending.mockResolvedValueOnce(undefined);
  await expect(journal.pending(scope)).rejects.toThrow();
  await expect(journal.prepare({...scope,origin:origin+'/'},target)).rejects.toThrow();
  expect(native.prepare).not.toHaveBeenCalled();
});
test('native preparation cannot substitute target, accept malformed metadata or null',async()=>{
  const {native,journal}=setup();
  for(const value of [null,{...record,caseId:uid(9)},{...record,requestId:'bad'},{...record,extra:true}]){
    native.prepare.mockResolvedValueOnce(value);
    await expect(journal.prepare(scope,target)).rejects.toThrow();
  }
  await expect(journal.prepare(scope,{...target,evidenceId:'invalid'})).rejects.toThrow();
  expect(native.prepare).toHaveBeenCalledTimes(4);
});
test('observation needs literal true; no implicit success from native response',async()=>{
  const {native,journal}=setup();
  for(const value of [false,undefined,'true',1]){
    native.observe.mockResolvedValueOnce(value);
    await expect(journal.observe(scope,record)).rejects.toThrow();
  }
});
test('staged composition persists native UUID before one POST and exact GET precedes observation',async()=>{
  const {native,client,deps}=setup();
  const app=createNativeHoldReviewSubmission(deps);
  await app.submit(submit);
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledWith({...q,accessToken:'test-token',requestId,evidenceId});
  expect(native.prepare.mock.invocationCallOrder[0]).toBeLessThan(client.submitSaleRecoveryReview.mock.invocationCallOrder[0]);
  expect(native.observe).not.toHaveBeenCalled();
  await app.recover(input);
  expect(client.saleRecoveryReviewStatus.mock.invocationCallOrder[0]).toBeLessThan(native.observe.mock.invocationCallOrder[0]);
  expect(native.observe).toHaveBeenCalledWith(...scopeArgs,...targetArgs,requestId);
});
test('lost response is recovered on recreated composition without another POST',async()=>{
  const {native,client,deps}=setup();
  client.submitSaleRecoveryReview.mockRejectedValueOnce(new Error('timeout'));
  await expect(createNativeHoldReviewSubmission(deps).submit(submit)).rejects.toThrow();
  const restarted=createNativeHoldReviewSubmission(deps);
  await expect(restarted.submit(submit)).rejects.toThrow();
  await expect(restarted.recover(input)).resolves.toEqual(entry);
  expect(native.prepare).toHaveBeenCalledTimes(1);
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
});
test('missing native module prevents POST; failed observation cannot resolve in-memory obligation',async()=>{
  const {native,client,deps}=setup();
  deps.getNative.mockReturnValueOnce(undefined);
  await expect(createNativeHoldReviewSubmission(deps).submit(submit)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
  const app=createNativeHoldReviewSubmission(deps);
  await app.submit(submit);
  native.observe.mockRejectedValueOnce(new Error('disk'));
  await expect(app.recover(input)).rejects.toThrow();
  expect(app.isBlocked()).toBe(true);
  await expect(app.submit(submit)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).toHaveBeenCalledTimes(1);
});

