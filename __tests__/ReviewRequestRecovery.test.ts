import {createReviewRequestRecovery} from '../src/infrastructure/sqlite/ReviewRequestRecovery';

const scope={origin:'https://pos.example.test',actorId:'47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  merchantId:'47b92363-b8a2-4cc3-8dc1-a27782a282c2',storeId:'47b92363-b8a2-4cc3-8dc1-a27782a282c3',
  terminalId:'47b92363-b8a2-4cc3-8dc1-a27782a282c4',clientTransactionId:'47b92363-b8a2-4cc3-8dc1-a27782a282c5',
  caseId:'47b92363-b8a2-4cc3-8dc1-a27782a282c6'};
const evidenceId='47b92363-b8a2-4cc3-8dc1-a27782a282c7';
const requestId='47b92363-b8a2-4cc3-8dc1-a27782a282c8';
const identity={evidenceId,requestId};
const args=[scope.origin,scope.actorId,scope.merchantId,scope.storeId,scope.terminalId,scope.clientTransactionId,scope.caseId];

test('native adapter passes exact scope and decodes native-generated identity',async()=>{
  const native={pending:jest.fn().mockResolvedValue(identity),prepare:jest.fn().mockResolvedValue(identity)};
  const recovery=createReviewRequestRecovery(()=>native);
  await expect(recovery.prepare(scope,evidenceId)).resolves.toEqual({...scope,...identity});
  expect(native.prepare).toHaveBeenCalledWith(...args,evidenceId);
  await expect(recovery.pending(scope)).resolves.toEqual({...scope,...identity});
  expect(native.pending).toHaveBeenCalledWith(...args);
  native.pending.mockResolvedValueOnce(null);
  await expect(recovery.pending(scope)).resolves.toBeNull();
});

test('absent or unreadable native module cannot become empty journal',async()=>{
  await expect(createReviewRequestRecovery(()=>undefined).pending(scope)).rejects.toThrow();
  const native={pending:jest.fn().mockRejectedValue(new Error('foreign scope')),prepare:jest.fn()};
  await expect(createReviewRequestRecovery(()=>native).pending(scope)).rejects.toThrow();
  expect(native.prepare).not.toHaveBeenCalled();
});

test('invalid origin or scope cannot reach native',async()=>{
  const native={pending:jest.fn(),prepare:jest.fn()};
  const recovery=createReviewRequestRecovery(()=>native);
  await expect(recovery.pending({...scope,origin:'http://pos.example.test'})).rejects.toThrow();
  await expect(recovery.prepare({...scope,caseId:'invalid'},evidenceId)).rejects.toThrow();
  expect(native.pending).not.toHaveBeenCalled();expect(native.prepare).not.toHaveBeenCalled();
});

test('native responses reject malformed identities and unexpected authority',async()=>{
  const native={pending:jest.fn(),prepare:jest.fn()};
  const recovery=createReviewRequestRecovery(()=>native);
  for(const value of [undefined,{},true,{...identity,release:true},{...identity,requestId:'invalid'}]){
    native.pending.mockResolvedValueOnce(value);
    await expect(recovery.pending(scope)).rejects.toThrow();
  }
  native.prepare.mockResolvedValueOnce(null);
  await expect(recovery.prepare(scope,evidenceId)).rejects.toThrow();
  native.prepare.mockResolvedValueOnce({...identity,evidenceId:scope.caseId});
  await expect(recovery.prepare(scope,evidenceId)).rejects.toThrow();
});
