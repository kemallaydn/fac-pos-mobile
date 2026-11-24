import {createSalePreparation} from '../src/features/recovery/createSalePreparation';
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
  context:{userId:actorId,merchants:[{id:merchantId,name:'Merchant',role:'CASHIER',
    stores:[{id:storeId,code:'S',name:'Store'}]}]},
};
const input={baseUrl:origin,session,merchantId,storeId,terminalId};
const scope={origin,actorId,merchantId,storeId,terminalId};

function setup(){
  const client={
    context:jest.fn().mockResolvedValue(session.context),
    eligibleTerminals:jest.fn().mockResolvedValue({terminals:[{id:terminalId,code:'T'}]}),
  };
  const deps={
    clientForOrigin:jest.fn().mockReturnValue(client),
    readDevice:jest.fn().mockResolvedValue('EMPTY'),
    prepare:jest.fn().mockResolvedValue(clientTransactionId),
    isCurrent:jest.fn().mockReturnValue(true),
  };
  return {client,deps,coordinator:createSalePreparation(deps)};
}

test('fresh actor, terminal and empty journal precede one durable preparation',async()=>{
  const {client,deps,coordinator}=setup();
  expect(coordinator.getState()).toBe('IDLE');
  const result=await coordinator.prepare(input);
  expect(result).toEqual({state:'PREPARED',scope,clientTransactionId});
  expect(deps.clientForOrigin).toHaveBeenCalledWith(origin);
  expect(client.context).toHaveBeenCalledWith(session.accessToken);
  expect(client.eligibleTerminals).toHaveBeenCalledWith({accessToken:session.accessToken,merchantId,storeId});
  expect(deps.prepare).toHaveBeenCalledWith(scope);
  const order=[client.context,client.eligibleTerminals,deps.readDevice,deps.prepare]
    .map(fn=>fn.mock.invocationCallOrder[0]);
  expect(order).toEqual([...order].sort((a,b)=>a-b));
  expect(coordinator.getState()).toBe('PREPARED');
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(deps.prepare).toHaveBeenCalledTimes(1);
});

test('concurrent start cannot create a second operation',async()=>{
  const {deps,coordinator}=setup();
  const first=coordinator.prepare(input);
  expect(coordinator.getState()).toBe('CHECKING');
  await expect(coordinator.prepare(input)).rejects.toThrow();
  await expect(first).resolves.toMatchObject({clientTransactionId});
  expect(deps.prepare).toHaveBeenCalledTimes(1);
});

test('expired actor, foreign context and revoked terminal cannot write',async()=>{
  const {client,deps,coordinator}=setup();
  await expect(coordinator.prepare({...input,session:{...session,accessTokenExpiresAt:'2000-01-01T00:00:00Z'}})).rejects.toThrow();
  expect(client.context).not.toHaveBeenCalled();
  client.context.mockResolvedValue({...session.context,userId:terminalId});
  await expect(coordinator.prepare(input)).rejects.toThrow();
  client.context.mockResolvedValue(session.context);
  client.eligibleTerminals.mockResolvedValue({terminals:[]});
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(deps.readDevice).not.toHaveBeenCalled();
  expect(deps.prepare).not.toHaveBeenCalled();
});

test.each(['BLOCKED','UNAVAILABLE'])('journal %s blocks preparation',async signal=>{
  const {deps,coordinator}=setup();
  deps.readDevice.mockResolvedValue(signal);
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(coordinator.getState()).toBe('BLOCKED');
  expect(deps.prepare).not.toHaveBeenCalled();
});

test('unreadable journal never reaches native write',async()=>{
  const {deps,coordinator}=setup();
  deps.readDevice.mockRejectedValue(new Error('unreadable'));
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(coordinator.getState()).toBe('BLOCKED');
  expect(deps.prepare).not.toHaveBeenCalled();
});

test('lost write response blocks retries, even when journal had been empty',async()=>{
  const {deps,coordinator}=setup();
  deps.prepare.mockRejectedValue(new Error('lost response'));
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(coordinator.getState()).toBe('BLOCKED');
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(deps.prepare).toHaveBeenCalledTimes(1);
});

test('malformed native identity is not a successful preparation',async()=>{
  const {deps,coordinator}=setup();
  deps.prepare.mockResolvedValue({id:clientTransactionId});
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(coordinator.getState()).toBe('BLOCKED');
});

test('session invalidated before write does not create a record',async()=>{
  const {deps,coordinator}=setup();
  deps.readDevice.mockImplementation(async()=>{
    deps.isCurrent.mockReturnValue(false);
    return 'EMPTY';
  });
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(deps.prepare).not.toHaveBeenCalled();
});

test('session invalidated during write preserves blocking state',async()=>{
  const {deps,coordinator}=setup();
  deps.prepare.mockImplementation(async()=>{
    deps.isCurrent.mockReturnValue(false);
    return clientTransactionId;
  });
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(coordinator.getState()).toBe('BLOCKED');
  await expect(coordinator.prepare(input)).rejects.toThrow();
  expect(deps.prepare).toHaveBeenCalledTimes(1);
});
