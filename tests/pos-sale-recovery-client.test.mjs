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

const evidenceInput={...input,caseId:handoff.caseId,page:0,limit:20};
const evidenceEntry={evidenceId:'47b92363-b8a2-4cc3-8dc1-a27782a282c4',
  providerKind:'TMS',observation:'RECORDED',observedAt:'2026-11-24T12:00:00Z',
  recordedAt:'2026-11-24T12:00:01Z',disposition:'HOLD'};
const evidencePage={...scope,caseId:handoff.caseId,page:0,hasNext:false,entries:[evidenceEntry]};
test('historical evidence uses exact scoped GET without cache or body',async()=>{
  const api=client(async(url,init)=>{
    const u=new URL(url);
    assert.equal(u.pathname,'/api/v1/sale-recovery/evidence');
    assert.deepEqual(Object.fromEntries(u.searchParams),{...scope,caseId:handoff.caseId,page:'0',limit:'20'});
    assert.equal(init.method,'GET');assert.equal(init.body,undefined);
    assert.equal(init.headers['Cache-Control'],'no-store');
    return json(evidencePage);
  });
  assert.deepEqual(await api.saleRecoveryEvidence(evidenceInput),evidencePage);
});
test('evidence fails closed on mismatched scope, wrong provider, time, release and duplicates',async()=>{
  for(const value of [{...evidencePage,caseId:input.terminalId},
    {...evidencePage,hasNext:true},{...evidencePage,entries:[evidenceEntry,evidenceEntry]},
    ...[{providerKind:'ACQUIRER'},{disposition:'RELEASE'},{observedAt:'2026-11-24T12:00:02Z'},
      {observedAt:'2026-11-24T11:54:00Z'},{releaseAllowed:true}].map(patch=>({...evidencePage,entries:[{...evidenceEntry,...patch}]}))]){
    await assert.rejects(client(async()=>json(value)).saleRecoveryEvidence(evidenceInput),
      e=>e instanceof PosApiFailure&&e.kind==='INVALID_RESPONSE');
  }
  assert.deepEqual((await client(async()=>json({...evidencePage,entries:[]})).saleRecoveryEvidence(evidenceInput)).entries,[]);
});

const reviewEntry={requestId:'47b92363-b8a2-4cc3-8dc1-a27782a282c5',
  evidenceId:evidenceEntry.evidenceId,ownRequest:false,requestedAt:'2026-11-24T12:00:00Z',
  expiresAt:'2026-11-24T12:05:00Z',state:'HOLD_APPROVED',decidedAt:'2026-11-24T12:00:01Z'};
const reviewPage={...scope,caseId:handoff.caseId,page:0,hasNext:false,entries:[reviewEntry]};
test('historical review requests are exact scoped GET without cache or body',async()=>{
  const api=client(async(url,init)=>{
    const u=new URL(url);
    assert.equal(u.pathname,'/api/v1/sale-recovery/review-requests');
    assert.deepEqual(Object.fromEntries(u.searchParams),{...scope,caseId:handoff.caseId,page:'0',limit:'20'});
    assert.equal(init.method,'GET');assert.equal(init.body,undefined);
    assert.equal(init.headers['Cache-Control'],'no-store');
    return json(reviewPage);
  });
  assert.deepEqual(await api.saleRecoveryReviewRequests(evidenceInput),reviewPage);
});
test('review request decoder rejects scope, incompatible decision times and extra release authority',async()=>{
  for(const value of [{...reviewPage,caseId:input.terminalId},
    {...reviewPage,entries:[reviewEntry,reviewEntry]},
    ...[{state:'APPROVED'},{ownRequest:'false'},{decidedAt:null},{state:'PENDING'},
      {decidedAt:reviewEntry.expiresAt},{expiresAt:'2026-11-24T12:06:00Z'},
      {releaseAllowed:true}].map(patch=>({...reviewPage,entries:[{...reviewEntry,...patch}]}))]){
    await assert.rejects(client(async()=>json(value)).saleRecoveryReviewRequests(evidenceInput),
      e=>e instanceof PosApiFailure&&e.kind==='INVALID_RESPONSE');
  }
  const pending={...reviewEntry,state:'PENDING',decidedAt:null};
  assert.deepEqual((await client(async()=>json({...reviewPage,entries:[pending]})).saleRecoveryReviewRequests(evidenceInput)).entries,[pending]);
});

test('exact request refresh uses six identifiers, not a stale page',async()=>{
  const inputStatus={...input,caseId:handoff.caseId,requestId:reviewEntry.requestId};
  const exact={...scope,caseId:handoff.caseId,entry:reviewEntry};
  const api=client(async(url,init)=>{
    const u=new URL(url);
    assert.equal(u.pathname,'/api/v1/sale-recovery/review-requests/'+reviewEntry.requestId);
    assert.deepEqual(Object.fromEntries(u.searchParams),{...scope,caseId:handoff.caseId});
    assert.equal(init.method,'GET');assert.equal(init.body,undefined);
    assert.equal(init.headers['Cache-Control'],'no-store');
    return json(exact);
  });
  assert.deepEqual(await api.saleRecoveryReviewRequestStatus(inputStatus),exact);
  for(const value of [{...exact,caseId:input.terminalId},
      {...exact,entry:{...reviewEntry,requestId:input.terminalId}},
      {...exact,entry:{...reviewEntry,releaseAllowed:true}},
      {...exact,entry:{...reviewEntry,decidedAt:reviewEntry.expiresAt}}]){
    await assert.rejects(client(async()=>json(value)).saleRecoveryReviewRequestStatus(inputStatus),
      e=>e instanceof PosApiFailure&&e.kind==='INVALID_RESPONSE');
  }
});

const submitInput={...input,caseId:handoff.caseId,evidenceId:evidenceEntry.evidenceId,requestId:reviewEntry.requestId};
const submitReceipt={...scope,caseId:handoff.caseId,evidenceId:evidenceEntry.evidenceId,requestId:reviewEntry.requestId,
  expiresAt:reviewEntry.expiresAt,duplicate:false};
test('HOLD request submits exact durable identity without actor, decision, body or cache',async()=>{
  let calls=0;
  const api=client(async(url,init)=>{
    calls++;
    const u=new URL(url);
    assert.equal(u.pathname,'/api/v1/sale-recovery/review-requests/'+submitInput.requestId+'/submit');
    assert.deepEqual(Object.fromEntries(u.searchParams),{...scope,caseId:handoff.caseId,evidenceId:evidenceEntry.evidenceId});
    assert.equal(init.method,'POST');assert.equal(init.body,undefined);
    assert.equal(init.headers.Authorization,'Bearer '+accessToken);
    assert.equal(init.headers['Cache-Control'],'no-store');
    return json(submitReceipt);
  });
  assert.deepEqual(await api.submitSaleRecoveryReviewRequest(submitInput),submitReceipt);
  await assert.rejects(api.submitSaleRecoveryReviewRequest({...submitInput,requestId:'../release'}),
    e=>e instanceof PosApiFailure&&e.kind==='CONFIGURATION');
  assert.equal(calls,1);
});
test('HOLD submission never retries a lost response or fabricates a receipt',async()=>{
  let calls=0;
  await assert.rejects(client(async()=>{calls++;throw new Error('lost response');})
    .submitSaleRecoveryReviewRequest(submitInput),e=>e instanceof PosApiFailure&&e.kind==='NETWORK_UNAVAILABLE');
  assert.equal(calls,1);
  for(const value of [{...submitReceipt,caseId:input.terminalId},
      {...submitReceipt,evidenceId:input.terminalId},{...submitReceipt,requestId:input.terminalId},
      {...submitReceipt,duplicate:'false'},{...submitReceipt,expiresAt:'invalid'},
      {...submitReceipt,releaseAllowed:true}]){
    await assert.rejects(client(async()=>json(value)).submitSaleRecoveryReviewRequest(submitInput),
      e=>e instanceof PosApiFailure&&e.kind==='INVALID_RESPONSE');
  }
  assert.deepEqual(await client(async()=>json({...submitReceipt,duplicate:true}))
    .submitSaleRecoveryReviewRequest(submitInput),{...submitReceipt,duplicate:true});
  await assert.rejects(client(async()=>({ok:false,status:409,json:async()=>({})}))
    .submitSaleRecoveryReviewRequest(submitInput),e=>e instanceof PosApiFailure&&e.kind==='HTTP_ERROR');
});
