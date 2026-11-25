import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient,PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';
const input={accessToken:'verified-token',merchantId:'47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId:'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',terminalId:'d05a5ddd-7aa0-44e8-9c84-e28e28c2e470',
  clientTransactionId:'47b92363-b8a2-4cc3-8dc1-a27782a282c2'};
const {accessToken,...scope}=input;
const expected={...scope,quoteBound:true,tenderJournalPresent:false,lifecycleJournalPresent:false,
  localCancellationRecorded:false,openReconciliation:true};
const client=transport=>createPosApiClient({baseUrl:'https://pos.example.test',transport});
const json=value=>({ok:true,status:200,json:async()=>value});
test('sale recovery is exact scoped GET only, no body or cache',async()=>{
  let calls=0;
  const api=client(async(url,init)=>{
    calls++;const u=new URL(url);
    assert.equal(u.pathname,'/api/v1/sale-recovery/status');
    assert.deepEqual(Object.fromEntries(u.searchParams),scope);
    assert.equal(init.method,'GET');assert.equal(init.body,undefined);
    assert.equal(init.headers.Authorization,'Bearer '+accessToken);
    assert.equal(init.headers['Cache-Control'],'no-store');
    return json(expected);
  });
  assert.deepEqual(await api.saleRecoveryStatus(input),expected);
  await assert.rejects(api.saleRecoveryStatus({...input,terminalId:'../pay'}),e=>e instanceof PosApiFailure&&e.kind==='CONFIGURATION');
  assert.equal(calls,1);
});
test('foreign or ambiguous metadata rejected, missing row never fabricates flags',async()=>{
  for(const value of [{...expected,storeId:input.merchantId},{...expected,clientTransactionId:input.terminalId},
    {...expected,quoteBound:'true'},{...expected,paymentCompleted:true},null]) {
    await assert.rejects(client(async()=>json(value)).saleRecoveryStatus(input),
      e=>e instanceof PosApiFailure&&e.kind==='INVALID_RESPONSE');
  }
  await assert.rejects(client(async()=>({ok:false,status:404,json:async()=>({})})).saleRecoveryStatus(input),
    e=>e instanceof PosApiFailure);
});

const handoff={...scope,caseId:'47b92363-b8a2-4cc3-8dc1-a27782a282c3',
  reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T12:00:00Z'};
test('exact open case handoff uses a separate GET and no body',async()=>{
  let calls=0;
  const api=client(async(url,init)=>{
    calls++;
    const u=new URL(url);
    assert.equal(u.pathname,'/api/v1/sale-recovery/reconciliation');
    assert.deepEqual(Object.fromEntries(u.searchParams),scope);
    assert.equal(init.method,'GET');assert.equal(init.body,undefined);
    assert.equal(init.headers.Authorization,'Bearer '+accessToken);
    return json(handoff);
  });
  assert.deepEqual(await api.saleRecoveryReconciliation(input),handoff);
  await assert.rejects(api.saleRecoveryReconciliation({...input,terminalId:'invalid'}));
  assert.equal(calls,1);
});
test('handoff rejects foreign sale, unknown reason, closed state and extra release authority',async()=>{
  for(const value of [{...handoff,clientTransactionId:input.terminalId},
    {...handoff,reason:'UNKNOWN'},{...handoff,status:'RESOLVED'},
    {...handoff,openedAt:'invalid'},{...handoff,caseId:'invalid'},{...handoff,releaseAllowed:true}]) {
    await assert.rejects(client(async()=>json(value)).saleRecoveryReconciliation(input),
      e=>e instanceof PosApiFailure&&e.kind==='INVALID_RESPONSE');
  }
  await assert.rejects(client(async()=>({ok:false,status:404,json:async()=>({})})).saleRecoveryReconciliation(input));
});
