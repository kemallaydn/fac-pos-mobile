import {queryScopedSaleRecovery} from '../src/features/recovery/queryScopedSaleRecovery';
import {createScopedSaleRecoveryRead} from '../src/infrastructure/sqlite/SaleRecoveryRead';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const actorId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const merchantId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const storeId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const terminalId='47b92363-b8a2-4cc3-8dc1-a27782a282c2';
const clientTransactionId='47b92363-b8a2-4cc3-8dc1-a27782a282c3';
const origin='https://pos.example.test';
const session:PosSessionSnapshot={
  accessToken:'test-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:actorId,displayName:'Operator'},
  context:{userId:actorId,merchants:[{id:merchantId,name:'Merchant',role:'OWNER',
    stores:[{id:storeId,code:'S',name:'Store'}]}]},
};
const input={baseUrl:origin,session,merchantId,storeId,terminalId};
const scope={origin,actorId,merchantId,storeId,terminalId};
const status={merchantId,storeId,terminalId,clientTransactionId,
  quoteBound:true,tenderJournalPresent:false,lifecycleJournalPresent:false,
  localCancellationRecorded:false,openReconciliation:true};

function dependencies(){
  return {
    client:{
      context:jest.fn().mockResolvedValue(session.context),
      eligibleTerminals:jest.fn().mockResolvedValue({terminals:[{id:terminalId,code:'T'}]}),
      saleRecoveryStatus:jest.fn().mockResolvedValue(status),
    },
    read:jest.fn().mockResolvedValue(clientTransactionId),
    isCurrent:jest.fn().mockReturnValue(true),
  };
}

test('native read validates canonical origin, exact IDs and UUID result',async()=>{
  const pendingFor=jest.fn().mockResolvedValue(clientTransactionId);
  const read=createScopedSaleRecoveryRead(()=>({pendingFor}));
  await expect(read(scope)).resolves.toBe(clientTransactionId);
  expect(pendingFor).toHaveBeenCalledWith(origin,actorId,merchantId,storeId,terminalId);
  await expect(read({...scope,origin:origin+'/'})).rejects.toThrow();
  await expect(read({...scope,actorId:'invalid'})).rejects.toThrow();
  expect(pendingFor).toHaveBeenCalledTimes(1);
  pendingFor.mockResolvedValue({transactionId:clientTransactionId});
  await expect(read(scope)).rejects.toThrow();
  pendingFor.mockRejectedValue(new Error('scope mismatch'));
  await expect(read(scope)).rejects.toThrow();
  await expect(createScopedSaleRecoveryRead(()=>undefined)(scope)).rejects.toThrow();
});

test('fresh context and eligible terminal precede local match and exact GET',async()=>{
  const deps=dependencies();
  await expect(queryScopedSaleRecovery(input,deps)).resolves.toEqual(status);
  expect(deps.client.context).toHaveBeenCalledWith(session.accessToken);
  expect(deps.client.eligibleTerminals).toHaveBeenCalledWith({accessToken:session.accessToken,merchantId,storeId});
  expect(deps.read).toHaveBeenCalledWith(scope);
  expect(deps.client.saleRecoveryStatus).toHaveBeenCalledWith({accessToken:session.accessToken,merchantId,storeId,terminalId,clientTransactionId});
  const order=[deps.client.context,deps.client.eligibleTerminals,deps.read,deps.client.saleRecoveryStatus]
    .map(fn=>fn.mock.invocationCallOrder[0]);
  expect(order).toEqual([...order].sort((a,b)=>a-b));
});

test('changed actor or role and missing terminal never access native identity',async()=>{
  const deps=dependencies();
  deps.client.context.mockResolvedValue({...session.context,userId:terminalId});
  await expect(queryScopedSaleRecovery(input,deps)).rejects.toThrow();
  deps.client.context.mockResolvedValue({...session.context,merchants:[{...session.context.merchants[0],role:'CASHIER'}]});
  await expect(queryScopedSaleRecovery(input,deps)).rejects.toThrow();
  deps.client.context.mockResolvedValue(session.context);
  deps.client.eligibleTerminals.mockResolvedValue({terminals:[]});
  await expect(queryScopedSaleRecovery(input,deps)).rejects.toThrow();
  expect(deps.read).not.toHaveBeenCalled();
  expect(deps.client.saleRecoveryStatus).not.toHaveBeenCalled();
});

test('unbound, foreign, unreadable and empty journal never transmit an ID',async()=>{
  const deps=dependencies();
  deps.read.mockRejectedValue(new Error('scope unavailable'));
  await expect(queryScopedSaleRecovery(input,deps)).rejects.toThrow();
  deps.read.mockResolvedValue(null);
  await expect(queryScopedSaleRecovery(input,deps)).resolves.toBeNull();
  expect(deps.client.saleRecoveryStatus).not.toHaveBeenCalled();
});

test('scope invalidation during native lookup prevents subsequent server query',async()=>{
  const deps=dependencies();
  deps.read.mockImplementation(async()=>{
    deps.isCurrent.mockReturnValue(false);
    return clientTransactionId;
  });
  await expect(queryScopedSaleRecovery(input,deps)).rejects.toThrow();
  expect(deps.client.saleRecoveryStatus).not.toHaveBeenCalled();
});

test('expired session cannot perform even the initial GET',async()=>{
  const deps=dependencies();
  await expect(queryScopedSaleRecovery({...input,session:{...session,accessTokenExpiresAt:'2000-01-01T00:00:00Z'}},deps)).rejects.toThrow();
  expect(deps.client.context).not.toHaveBeenCalled();
  expect(deps.read).not.toHaveBeenCalled();
});

test('silent scoped native read rejects at deadline and never forwards a late UUID',async()=>{
  jest.useFakeTimers();
  try {
    let resolve!:(value:string)=>void;
    const pendingFor=jest.fn().mockImplementation(()=>new Promise<string>(yes=>{resolve=yes;}));
    const deps=dependencies();
    const read=createScopedSaleRecoveryRead(()=>({pendingFor}));
    const result=queryScopedSaleRecovery(input,{...deps,read});
    const rejected=expect(result).rejects.toThrow('Local recovery unavailable');
    await jest.advanceTimersByTimeAsync(0);
    expect(pendingFor).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(4999);
    expect(deps.client.saleRecoveryStatus).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await rejected;
    resolve(clientTransactionId);
    await jest.advanceTimersByTimeAsync(0);
    expect(deps.client.saleRecoveryStatus).not.toHaveBeenCalled();
    expect(pendingFor).toHaveBeenCalledTimes(1);
  } finally {jest.useRealTimers();}
});

test('late native rejection is handled, while real empty remains distinct from timeout',async()=>{
  jest.useFakeTimers();
  try {
    let fail!:(error:Error)=>void;
    const pendingFor=jest.fn().mockImplementation(()=>new Promise<unknown>((_,reject)=>{fail=reject;}));
    const read=createScopedSaleRecoveryRead(()=>({pendingFor}));
    const result=read(scope);
    const rejected=expect(result).rejects.toThrow('Local recovery unavailable');
    await jest.advanceTimersByTimeAsync(5000);
    await rejected;
    fail(new Error('private native diagnostic'));
    await jest.advanceTimersByTimeAsync(0);
    pendingFor.mockResolvedValueOnce(null);
    await expect(read(scope)).resolves.toBeNull();
    expect(pendingFor).toHaveBeenCalledTimes(2);
  } finally {jest.useRealTimers();}
});

test('successful and rejected scoped reads clear their own deadline',async()=>{
  jest.useFakeTimers();
  const scheduled=jest.spyOn(globalThis,'setTimeout');
  const cleared=jest.spyOn(globalThis,'clearTimeout');
  try {
    const pendingFor=jest.fn().mockResolvedValueOnce(clientTransactionId)
      .mockRejectedValueOnce(new Error('private native diagnostic'));
    const read=createScopedSaleRecoveryRead(()=>({pendingFor}));
    await expect(read(scope)).resolves.toBe(clientTransactionId);
    await expect(read(scope)).rejects.toThrow('Local recovery unavailable');
    const deadlines=scheduled.mock.calls.flatMap((args,index)=>
      args[1]===5000?[scheduled.mock.results[index].value]:[]);
    expect(deadlines).toHaveLength(2);
    for(const handle of deadlines)expect(cleared).toHaveBeenCalledWith(handle);
  } finally {
    scheduled.mockRestore();cleared.mockRestore();jest.useRealTimers();
  }
});
