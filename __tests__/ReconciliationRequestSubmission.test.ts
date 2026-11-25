import {createReconciliationRequestSubmission,type PreparedReviewRequest} from '../src/features/recovery/createReconciliationRequestSubmission';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const actorId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const merchantId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const storeId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const terminalId='47b92363-b8a2-4cc3-8dc1-a27782a282c2';
const clientTransactionId='47b92363-b8a2-4cc3-8dc1-a27782a282c3';
const caseId='47b92363-b8a2-4cc3-8dc1-a27782a282c4';
const evidenceId='47b92363-b8a2-4cc3-8dc1-a27782a282c5';
const requestId='47b92363-b8a2-4cc3-8dc1-a27782a282c6';
const origin='https://pos.example.test';
const session:PosSessionSnapshot={
  accessToken:'test-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Owner'},context:{userId:actorId,
    merchants:[{id:merchantId,name:'Merchant',role:'OWNER',stores:[{id:storeId,name:'Store',code:'S'}]}]},
};
const input={baseUrl:origin,session,merchantId,storeId,terminalId,clientTransactionId,caseId};
const record={origin,actorId,merchantId,storeId,terminalId,clientTransactionId,caseId,evidenceId,requestId};
const receipt={merchantId,storeId,terminalId,clientTransactionId,caseId,evidenceId,requestId,
  expiresAt:'2026-11-25T12:05:00Z',duplicate:false};
const status={merchantId,storeId,terminalId,clientTransactionId,caseId,entry:{requestId,evidenceId,
  ownRequest:true,requestedAt:'2026-11-25T12:00:00Z',expiresAt:receipt.expiresAt,state:'PENDING',decidedAt:null}};

function setup(){
  let persisted:PreparedReviewRequest|null=null;
  const journal={pending:jest.fn(async()=>persisted),prepare:jest.fn(async()=>{persisted=record;return record;})};
  const ports={journal,context:jest.fn().mockResolvedValue(session.context),
    reconciliation:jest.fn().mockResolvedValue({merchantId,storeId,terminalId,clientTransactionId,caseId,
      status:'OPEN',reason:'TMS_UNCERTAIN',openedAt:'2026-11-25T11:00:00Z'}),submit:jest.fn().mockResolvedValue(receipt),status:jest.fn().mockResolvedValue(status),
    isCurrent:jest.fn().mockReturnValue(true)};
  return {ports,coordinator:createReconciliationRequestSubmission(input,ports)};
}

test('durable exact preparation and readback precede a single POST',async()=>{
  const {ports,coordinator}=setup();
  await expect(coordinator.submit(evidenceId)).resolves.toEqual(receipt);
  expect(ports.journal.pending).toHaveBeenCalledTimes(2);
  expect(ports.context).toHaveBeenCalledTimes(2);
  expect(ports.reconciliation).toHaveBeenCalledTimes(2);
  expect(ports.reconciliation.mock.invocationCallOrder[0]).toBeLessThan(ports.journal.prepare.mock.invocationCallOrder[0]);
  expect(ports.reconciliation.mock.invocationCallOrder[1]).toBeLessThan(ports.submit.mock.invocationCallOrder[0]);
  expect(ports.journal.prepare.mock.invocationCallOrder[0]).toBeLessThan(ports.journal.pending.mock.invocationCallOrder[1]);
  expect(ports.journal.pending.mock.invocationCallOrder[1]).toBeLessThan(ports.submit.mock.invocationCallOrder[0]);
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  expect(ports.submit).toHaveBeenCalledTimes(1);
});

test('lost POST response recovers exact status only, never a second submission',async()=>{
  const {ports,coordinator}=setup();
  ports.submit.mockRejectedValue(new Error('lost response'));
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  const restored=createReconciliationRequestSubmission(input,ports);
  await expect(restored.submit(evidenceId)).rejects.toThrow();
  await expect(restored.inspect()).resolves.toEqual(status);
  expect(ports.submit).toHaveBeenCalledTimes(1);
  expect(ports.journal.prepare).toHaveBeenCalledTimes(1);
});

test('unreadable or mismatched journal blocks transport',async()=>{
  const {ports,coordinator}=setup();
  ports.journal.pending.mockRejectedValueOnce(new Error('unreadable'));
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  expect(ports.journal.prepare).not.toHaveBeenCalled();
  expect(ports.submit).not.toHaveBeenCalled();
  const next=setup();
  next.ports.journal.prepare.mockResolvedValueOnce({...record,storeId:merchantId});
  await expect(next.coordinator.submit(evidenceId)).rejects.toThrow();
  expect(next.ports.submit).not.toHaveBeenCalled();
});

test('concurrent submissions and logout before dispatch cannot create another POST',async()=>{
  const {ports,coordinator}=setup();
  const first=coordinator.submit(evidenceId);
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  await first;
  expect(ports.submit).toHaveBeenCalledTimes(1);
  const next=setup();
  next.ports.journal.prepare.mockImplementationOnce(async()=>{
    next.ports.isCurrent.mockReturnValue(false);return record;
  });
  await expect(next.coordinator.submit(evidenceId)).rejects.toThrow();
  expect(next.ports.submit).not.toHaveBeenCalled();
});

test('foreign status or evidence cannot complete a persisted request',async()=>{
  const {ports,coordinator}=setup();
  await coordinator.submit(evidenceId);
  ports.status.mockResolvedValueOnce({...status,entry:{...status.entry,ownRequest:false}});
  await expect(coordinator.inspect()).rejects.toThrow();
  expect(ports.submit).toHaveBeenCalledTimes(1);
});

test('revoked owner or foreign case cannot create a local request',async()=>{
  const first=setup();
  first.ports.context.mockResolvedValueOnce({...session.context,
    merchants:[{...session.context.merchants[0],role:'MANAGER'}]});
  await expect(first.coordinator.submit(evidenceId)).rejects.toThrow();
  expect(first.ports.journal.pending).not.toHaveBeenCalled();
  expect(first.ports.journal.prepare).not.toHaveBeenCalled();
  expect(first.ports.submit).not.toHaveBeenCalled();
  const next=setup();
  next.ports.reconciliation.mockResolvedValueOnce({merchantId,storeId,terminalId,clientTransactionId,
    caseId:evidenceId,status:'OPEN'});
  await expect(next.coordinator.submit(evidenceId)).rejects.toThrow();
  expect(next.ports.journal.prepare).not.toHaveBeenCalled();
  expect(next.ports.submit).not.toHaveBeenCalled();
});

test('revocation after durable preparation blocks transport and preserves original request',async()=>{
  const {ports,coordinator}=setup();
  ports.context.mockResolvedValueOnce(session.context).mockResolvedValueOnce({...session.context,merchants:[]});
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  expect(ports.journal.prepare).toHaveBeenCalledTimes(1);
  expect(ports.submit).not.toHaveBeenCalled();
  await expect(ports.journal.pending()).resolves.toEqual(record);
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  expect(ports.journal.prepare).toHaveBeenCalledTimes(1);
});

test('inspection rechecks current owner and open case before reading persisted identity',async()=>{
  const {ports,coordinator}=setup();
  await coordinator.submit(evidenceId);
  ports.context.mockResolvedValueOnce({...session.context,userId:merchantId});
  await expect(coordinator.inspect()).rejects.toThrow();
  expect(ports.status).not.toHaveBeenCalled();
});

test('missing record after ambiguous native write never means no review request',async()=>{
  const {ports,coordinator}=setup();
  ports.journal.prepare.mockRejectedValueOnce(new Error('uncertain write'));
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  await expect(coordinator.inspect()).rejects.toThrow('Previously uncertain');
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  expect(ports.journal.prepare).toHaveBeenCalledTimes(1);
  expect(ports.submit).not.toHaveBeenCalled();
  expect(ports.status).not.toHaveBeenCalled();
});

test('missing record after lost POST response cannot clear the blocked state',async()=>{
  const {ports,coordinator}=setup();
  ports.submit.mockRejectedValueOnce(new Error('lost POST response'));
  await expect(coordinator.submit(evidenceId)).rejects.toThrow();
  ports.journal.pending.mockResolvedValueOnce(null);
  await expect(coordinator.inspect()).rejects.toThrow('Previously uncertain');
  await expect(coordinator.inspect()).resolves.toEqual(status);
  expect(ports.submit).toHaveBeenCalledTimes(1);
});

test('fresh inspection may return null only before uncertainty',async()=>{
  const {ports,coordinator}=setup();
  await expect(coordinator.inspect()).resolves.toBeNull();
  expect(ports.status).not.toHaveBeenCalled();
});
