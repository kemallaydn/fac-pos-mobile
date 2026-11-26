import {verifyHoldReviewPreview,type HoldReviewPreview} from '../src/features/recovery/verifyHoldReviewPreview';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
const uid=(n:number)=>'47b92363-b8a2-4cc3-8dc1-a27782a282'+String(n).padStart(2,'0');
const actorId=uid(1),merchantId=uid(2),storeId=uid(3),terminalId=uid(4),
  clientTransactionId=uid(5),caseId=uid(6),evidenceId=uid(7),requestId=uid(8);
const origin='https://pos.example.test';
const scope={merchantId,storeId,terminalId,clientTransactionId,caseId};
const session:PosSessionSnapshot={accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Owner'},context:{userId:actorId,merchants:[
    {id:merchantId,name:'M',role:'OWNER',stores:[{id:storeId,name:'S',code:'S'}]}]}};
const handoff={...scope,status:'OPEN' as const,reason:'PAYMENT_UNCERTAIN' as const,openedAt:'2026-11-24T12:00:00Z'};
const entry={evidenceId,providerKind:'TMS' as const,observation:'RECORDED' as const,
  observedAt:'2026-11-24T12:01:00Z',recordedAt:'2026-11-24T12:01:00Z',disposition:'HOLD' as const};
const preview:HoldReviewPreview={handoff,entry,page:0,limit:20};
const input={origin,session,merchantId,storeId,preview};
const page={...scope,page:0,hasNext:false,entries:[entry]};
function setup(){
  const client={context:jest.fn().mockResolvedValue(session.context),
    saleRecoveryReconciliation:jest.fn().mockResolvedValue(handoff),
    saleRecoveryEvidence:jest.fn().mockResolvedValue(page),
    submitSaleRecoveryReview:jest.fn()};
  const deps={client,read:jest.fn().mockResolvedValue(null),isCurrent:jest.fn().mockReturnValue(true)};
  return {client,deps};
}
test('explicit preview checks owner, empty scoped journal, unchanged case and evidence without POST',async()=>{
  const {client,deps}=setup();
  await expect(verifyHoldReviewPreview(input,deps)).resolves.toBeUndefined();
  expect(client.context).toHaveBeenCalledTimes(2);
  expect(deps.read).toHaveBeenCalledTimes(2);
  expect(deps.read).toHaveBeenCalledWith({origin,actorId,merchantId,storeId});
  expect(client.saleRecoveryEvidence).toHaveBeenCalledWith({...scope,accessToken:'jwt-test',page:0,limit:20});
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
test('manager and mismatched owner denied before native read',async()=>{
  const {client,deps}=setup();
  const manager:PosSessionSnapshot={...session,context:{...session.context,
    merchants:[{...session.context.merchants[0],role:'MANAGER'}]}};
  await expect(verifyHoldReviewPreview({...input,session:manager},deps)).rejects.toThrow();
  client.context.mockResolvedValue({...session.context,userId:terminalId});
  await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  expect(deps.read).not.toHaveBeenCalled();
});
test('existing or unreadable journal blocks preview',async()=>{
  const {client,deps}=setup();
  deps.read.mockResolvedValueOnce({terminalId,clientTransactionId,caseId,evidenceId,requestId});
  await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  deps.read.mockRejectedValueOnce(new Error('unreadable'));
  await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  expect(client.saleRecoveryReconciliation).not.toHaveBeenCalled();
});
test('changed case, missing evidence, changed immutable evidence and wrong scope are refused',async()=>{
  const {client,deps}=setup();
  client.saleRecoveryReconciliation.mockResolvedValueOnce({...handoff,caseId:requestId});
  await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  for(const value of [{...page,entries:[]},{...page,entries:[{...entry,recordedAt:'2026-11-24T12:02:00Z'}]},
    {...page,storeId:requestId}]){
    client.saleRecoveryEvidence.mockResolvedValueOnce(value);
    await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  }
});
test('stale session and newly pending obligation cannot verify preview',async()=>{
  const {client,deps}=setup();
  client.saleRecoveryEvidence.mockImplementationOnce(async()=>{deps.isCurrent.mockReturnValue(false);return page;});
  await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  deps.isCurrent.mockReturnValue(true);
  deps.read.mockResolvedValueOnce(null).mockResolvedValueOnce({terminalId,clientTransactionId,caseId,evidenceId,requestId});
  await expect(verifyHoldReviewPreview(input,deps)).rejects.toThrow();
  expect(client.submitSaleRecoveryReview).not.toHaveBeenCalled();
});
