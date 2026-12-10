import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {openSplitTender,startTender,uncertainTender,verifyTender} from '../src/domain/sales/splitTender.ts';
import {previewCashChange} from '../src/domain/sales/cashChangePreview.ts';
import {assessCancellation} from '../src/domain/financial/cancellationPreview.ts';
import {decodeRefundCapacity,openRefundCapacity,refundCapacitySummary,startRefundProjection,
  uncertainRefundProjection,verifyRefundProjection,matchesRefundOriginal} from '../src/domain/financial/refundCapacity.ts';
import {decodeRefundFollowup,fiscalReceiptPreview,refundFollowupPreview,sameRefundFollowup} from '../src/domain/financial/fiscalObligations.ts';
import {decodeOriginalSaleBinding,decodeArchivedAmounts} from '../src/domain/financial/financialProjection.ts';

const fixtures=JSON.parse(readFileSync(new URL('./fixtures/financial-flow.sample.json',import.meta.url),'utf8'));
assert.equal(fixtures.classification,'SAMPLE');
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const unit={code:'TRY',minorDigits:2};
const initial={payment:'NOT_STARTED',recording:'NOT_STARTED',receipt:'NOT_STARTED',sync:'NOT_STARTED'};
const funded={...initial,payment:'CONFIRMED'};
const complete={payment:'CONFIRMED',recording:'CONFIRMED',receipt:'CONFIRMED',sync:'CONFIRMED'};
const scope={merchantId:id(1),storeId:id(2),terminalId:id(3),actorId:id(4)};
const binding={saleId:id(5),quoteId:id(6),quoteSha256:'a'.repeat(64),scope,currency:unit,grossMinor:'10000'};
function confirmedTender(state,number,method,amount){
  return verifyTender(startTender(state,id(number),method,unit,amount),id(number),'CONFIRMED',unit,amount,id(number+1000));
}
const paid=confirmedTender(confirmedTender(openSplitTender(unit,'10000'),7,'CASH','3000'),8,'CARD','7000');
const fresh=()=>openRefundCapacity(binding,paid,complete,false);
function cancellationFunding(kind){
  const empty=openSplitTender(unit,'1000');
  if(kind==='EMPTY')return empty;
  if(kind==='CARD_FULL')return confirmedTender(empty,7,'CARD','1000');
  if(kind==='CARD_PARTIAL')return confirmedTender(empty,7,'CARD','500');
  if(kind==='CASH_FULL')return confirmedTender(empty,7,'CASH','1000');
  const pending=startTender(empty,id(7),'CARD',unit,'1000');
  if(kind==='IN_FLIGHT')return pending;
  if(kind==='UNKNOWN')return uncertainTender(pending,id(7));
  return verifyTender(pending,id(7),'DECLINED',unit,'0',id(1007));
}
for(const sample of fixtures.cancellation){
  test('backend cancellation golden: '+sample.name,()=>{
    const result=assessCancellation(cancellationFunding(sample.funding),
      {INITIAL:initial,FUNDED:funded,COMPLETE:complete}[sample.phase],sample.sealed,sample.openCase,sample.refundHistory);
    assert.deepEqual(result,{decision:sample.decision,financialAuthority:'NONE',localMutationAllowed:false,providerActionAllowed:false});
  });
}
for(const sample of fixtures.refund){
  test('backend monetary refund golden: '+sample.name,()=>{
    let state=fresh();
    for(const step of sample.steps){
      state=startRefundProjection(state,id(step.id),id(step.target==='CASH'?7:8),unit,step.amount);
      state=uncertainRefundProjection(state,id(step.id));
      if(step.outcome!=='UNKNOWN')state=verifyRefundProjection(state,id(step.id),step.outcome,
        unit,step.outcome==='CONFIRMED'?step.amount:'0',id(step.id+2000));
    }
    const summary=refundCapacitySummary(state);
    assert.equal(summary.confirmedRefundMinor,sample.confirmed);
    assert.equal(summary.reservedMinor,sample.reserved);
    assert.equal(summary.unallocatedMinor,sample.remaining);
    assert.equal(summary.byOriginalTender.find(row=>row.originalTenderId===id(7)).unallocatedMinor,sample.cashRemaining);
    assert.equal(summary.byOriginalTender.find(row=>row.originalTenderId===id(8)).unallocatedMinor,sample.cardRemaining);
    assert.equal(summary.hasOutstanding,sample.outstanding);
    assert.equal(summary.reconciliationRequired,sample.reconciliation);
    assert.equal(summary.financialAuthority,'NONE');assert.equal(summary.automaticRetryAllowed,false);
    assert.equal(Object.isFrozen(state.attempts),true);
  });
}

test('opening requires complete funded exact quote currency/amount association and no case',()=>{
  for(const operation of [
    ()=>openRefundCapacity(binding,paid,complete,true),
    ()=>openRefundCapacity(binding,paid,initial,false),
    ()=>openRefundCapacity(binding,openSplitTender(unit,'10000'),complete,false),
    ()=>openRefundCapacity({...binding,grossMinor:'10001'},paid,complete,false),
    ()=>openRefundCapacity({...binding,currency:{code:'TRY',minorDigits:3}},paid,complete,false),
    ()=>openRefundCapacity({...binding,quoteSha256:'invalid'},paid,complete,false),
    ()=>openRefundCapacity(binding,paid,complete,'false'),
  ])assert.throws(operation);
  const state=fresh();
  assert.equal(matchesRefundOriginal(state,binding,paid),true);
  assert.equal(matchesRefundOriginal(state,{...binding,saleId:id(99)},paid),false);
  assert.equal(matchesRefundOriginal(state,{...binding,quoteId:id(99)},paid),false);
  assert.equal(matchesRefundOriginal(state,{...binding,quoteSha256:'b'.repeat(64)},paid),false);
  assert.equal(matchesRefundOriginal(state,{...binding,scope:{...scope,storeId:id(99)}},paid),false);
});

test('per-tender caps, immutable request IDs and exact currency cannot be bypassed',()=>{
  const initialState=fresh();
  const started=startRefundProjection(initialState,id(10),id(8),unit,'2000');
  const partial=verifyRefundProjection(started,id(10),'CONFIRMED',unit,'2000',id(2010));
  for(const operation of [
    ()=>startRefundProjection(partial,id(11),id(8),unit,'5001'),
    ()=>startRefundProjection(partial,id(11),id(7),unit,'3001'),
    ()=>startRefundProjection(partial,id(10),id(8),unit,'1'),
    ()=>startRefundProjection(partial,id(7),id(7),unit,'1'),
    ()=>startRefundProjection(partial,id(11),id(99),unit,'1'),
    ()=>startRefundProjection(partial,id(11),id(8),unit,'0'),
    ()=>startRefundProjection(partial,id(11),id(8),{code:'USD',minorDigits:2},'1'),
    ()=>startRefundProjection(partial,id(11),id(8),{code:'TRY',minorDigits:3},'1'),
  ])assert.throws(operation);
  assert.equal(refundCapacitySummary(initialState).unallocatedMinor,'10000');
  assert.equal(refundCapacitySummary(partial).unallocatedMinor,'8000');
});

test('unknown reserves capacity across reload and blocks refunds against every original tender',()=>{
  const state=uncertainRefundProjection(startRefundProjection(fresh(),id(10),id(8),unit,'4000'),id(10));
  const reloaded=decodeRefundCapacity(JSON.parse(JSON.stringify(state)));
  assert.equal(refundCapacitySummary(reloaded).byOriginalTender[1].unallocatedMinor,'3000');
  assert.throws(()=>startRefundProjection(reloaded,id(11),id(7),unit,'1'));
  assert.throws(()=>startRefundProjection(reloaded,id(11),id(8),unit,'1'));
  assert.throws(()=>uncertainRefundProjection(reloaded,id(10)));
  for(const args of [['CONFIRMED',unit,'3999',id(2010)],['DECLINED',unit,'1',id(2010)],
    ['CONFIRMED',{code:'USD',minorDigits:2},'4000',id(2010)],['CONFIRMED',unit,'4000',id(1007)]]){
    assert.throws(()=>verifyRefundProjection(reloaded,id(10),...args));
  }
  const declined=verifyRefundProjection(reloaded,id(10),'DECLINED',unit,'0',id(2010));
  assert.equal(refundCapacitySummary(declined).unallocatedMinor,'10000');
  assert.throws(()=>startRefundProjection(declined,id(10),id(8),unit,'1'));
  assert.throws(()=>verifyRefundProjection(declined,id(10),'CONFIRMED',unit,'4000',id(2011)));
});

test('evidence reuse, competing outstanding records and malformed histories are rejected',()=>{
  const done=verifyRefundProjection(startRefundProjection(fresh(),id(10),id(7),unit,'1'),id(10),'CONFIRMED',unit,'1',id(2010));
  const next=startRefundProjection(done,id(11),id(7),unit,'1');
  assert.throws(()=>verifyRefundProjection(next,id(11),'CONFIRMED',unit,'1',id(2010)));
  assert.throws(()=>decodeRefundCapacity({...next,attempts:[...next.attempts,
    {id:id(12),originalTenderId:id(8),amountMinor:'1',outcome:'UNKNOWN',evidenceId:null}]}));
  assert.throws(()=>decodeRefundCapacity({...next,attempts:[{...next.attempts[0],amountMinor:'01'}]}));
  assert.throws(()=>assessCancellation(cancellationFunding('EMPTY'),initial,false,false,undefined));
});

test('100 declined attempts retain capacity but do not allow unbounded new attempts',()=>{
  let state=fresh();
  for(let i=0;i<100;i++){
    state=startRefundProjection(state,id(100+i),id(7),unit,'1');
    state=verifyRefundProjection(state,id(100+i),'DECLINED',unit,'0',id(3000+i));
  }
  assert.equal(refundCapacitySummary(state).unallocatedMinor,'10000');
  assert.throws(()=>startRefundProjection(state,id(999),id(7),unit,'1'));
});

test('fiscal intent preserves unknown/duplicate recovery without print or resend permission',()=>{
  const before={...funded,recording:'CONFIRMED'};
  const inFlight={...before,receipt:'IN_FLIGHT'};
  const intent={binding,eventId:id(50),expectedVersion:2,duplicate:false};
  assert.equal(fiscalReceiptPreview(binding,before,null,false).nextStep,'PREPARATION_REVIEW_REQUIRED');
  assert.equal(fiscalReceiptPreview(binding,inFlight,intent,false).nextStep,'VERIFY_EXISTING_INTENT');
  for(const state of [{...inFlight,receipt:'UNKNOWN'},{...inFlight,receipt:'REJECTED'}]){
    const preview=fiscalReceiptPreview(binding,state,{...intent,duplicate:true},false);
    assert.equal(preview.nextStep,'RECONCILIATION_REQUIRED');
    assert.equal(preview.dispatchAllowed,false);assert.equal(preview.reprintAllowed,false);
    assert.equal(preview.physicalPrintVerified,false);assert.equal(preview.financialAuthority,'NONE');
  }
  const issued=fiscalReceiptPreview(binding,complete,{...intent,duplicate:true},false);
  assert.equal(issued.nextStep,'ISSUANCE_RECORDED');assert.equal(issued.reprintAllowed,false);
  assert.equal(fiscalReceiptPreview(binding,inFlight,null,false).nextStep,'RECONCILIATION_REQUIRED');
  assert.equal(fiscalReceiptPreview(binding,complete,intent,true).nextStep,'RECONCILIATION_REQUIRED');
  assert.throws(()=>fiscalReceiptPreview(binding,inFlight,{...intent,expectedVersion:4},false));
  assert.throws(()=>fiscalReceiptPreview(binding,inFlight,{...intent,binding:{...binding,saleId:id(99)}},false));
});

function followupScenario(){
  const original=confirmedTender(openSplitTender(unit,'24000'),7,'CARD','24000');
  const originalBinding={...binding,grossMinor:'24000'};
  const started=startRefundProjection(openRefundCapacity(originalBinding,original,complete,false),id(10),id(7),unit,'12000');
  const ledger=verifyRefundProjection(started,id(10),'CONFIRMED',unit,'12000',id(2010));
  const projection={allocationMode:'ITEM',binding:originalBinding,refundId:id(10),intentId:id(50),actorId:id(4),
    startVersion:fixtures.followup.startVersion,confirmedVersion:fixtures.followup.confirmedVersion,
    correction:fixtures.followup.correction,inspections:fixtures.followup.inspections,duplicate:false};
  return {started,ledger,projection};
}
test('backend confirmed-item followup golden preserves archived tax and requires separate physical/fiscal work',()=>{
  const {ledger,projection}=followupScenario();
  const result=refundFollowupPreview(ledger,projection);
  assert.deepEqual(result.followup.correction,{netMinor:'10000',taxMinor:'2000',grossMinor:'12000'});
  assert.equal(result.followup.inspections[0].quantity,1);
  assert.equal(result.fiscalCorrectionRequired,true);assert.equal(result.stockInspectionRequired,true);
  assert.equal(result.fiscalIssueAllowed,false);assert.equal(result.stockMovementAllowed,false);
  assert.equal(result.automaticRetryAllowed,false);assert.equal(Object.isFrozen(result.followup.inspections),true);
  assert.equal(sameRefundFollowup(projection,{...projection,duplicate:true}),true);
  assert.equal(sameRefundFollowup(projection,{...projection,intentId:id(51)}),false);
  assert.equal(sameRefundFollowup(projection,{...projection,actorId:id(52)}),false);
});

test('monetary-only, unconfirmed, mismatched and invented fiscal projections cannot become followup previews',()=>{
  const {started,ledger,projection}=followupScenario();
  assert.throws(()=>refundFollowupPreview(started,projection));
  assert.throws(()=>refundFollowupPreview(uncertainRefundProjection(started,id(10)),projection));
  for(const changed of [null,{...projection,allocationMode:'MONETARY'},
    {...projection,binding:{...projection.binding,quoteId:id(90)}},
    {...projection,refundId:id(90)}, {...projection,confirmedVersion:1},
    {...projection,correction:{netMinor:'10000',taxMinor:'0',grossMinor:'12000'}},
    {...projection,inspections:[]}, {...projection,inspections:[...projection.inspections,...projection.inspections]},
    {...projection,inspections:[{...projection.inspections[0],quantity:0}]},
    {...projection,inspections:[{...projection.inspections[0],amounts:{netMinor:'9999',taxMinor:'2000',grossMinor:'11999'}}]},
  ])assert.throws(()=>refundFollowupPreview(ledger,changed));
  assert.throws(()=>decodeRefundFollowup({...projection,approved:true}));
});

test('financial projections reject nested accessor fields without executing them',()=>{
  let reads=0;
  const accessor=(value,key,replacement)=>Object.defineProperty({...value},key,
    {enumerable:true,get(){reads++;return replacement;}});
  const {projection}=followupScenario();
  const pending=startRefundProjection(fresh(),id(10),id(7),unit,'1');
  const intent={binding,eventId:id(50),expectedVersion:2,duplicate:false};
  const operations=[
    ()=>decodeOriginalSaleBinding(accessor(binding,'quoteSha256','a'.repeat(64))),
    ()=>decodeOriginalSaleBinding({...binding,scope:accessor(scope,'actorId',id(4))}),
    ()=>decodeArchivedAmounts(accessor(projection.correction,'grossMinor','12000')),
    ()=>decodeRefundCapacity(accessor(pending,'attempts',pending.attempts)),
    ()=>decodeRefundCapacity({...pending,attempts:[accessor(pending.attempts[0],'outcome','UNKNOWN')]}),
    ()=>fiscalReceiptPreview(binding,{...complete,receipt:'IN_FLIGHT',sync:'NOT_STARTED'},
      accessor(intent,'duplicate',true),false),
    ()=>decodeRefundFollowup({...projection,
      inspections:[accessor(projection.inspections[0],'quantity',1)]}),
  ];
  for(const operation of operations){assert.throws(operation);assert.equal(reads,0);}
});

test('refund and inspection histories reject sparse arrays, accessor indices and attached fields',()=>{
  const pending=startRefundProjection(fresh(),id(10),id(7),unit,'1');
  const {projection}=followupScenario();
  assert.throws(()=>decodeRefundCapacity({...fresh(),attempts:Array(1)}));
  const sparseInspections=[...projection.inspections];
  sparseInspections.length++;
  assert.throws(()=>decodeRefundFollowup({...projection,inspections:sparseInspections}));
  for(const [key,decode,source] of [
    ['attempts',decodeRefundCapacity,pending],['inspections',decodeRefundFollowup,projection],
  ]){
    let reads=0;
    const accessor=[...source[key]];
    Object.defineProperty(accessor,'0',{get(){reads++;return source[key][0];}});
    assert.throws(()=>decode({...source,[key]:accessor}));assert.equal(reads,0);
    const attached=[...source[key]];
    Object.defineProperty(attached,'extra',{value:'hidden'});
    assert.throws(()=>decode({...source,[key]:attached}));
  }
});

test('decoded financial histories own their frozen records and reject non-data record identities',()=>{
  const pending=startRefundProjection(fresh(),id(10),id(7),unit,'1');
  const raw=JSON.parse(JSON.stringify(pending));
  const decoded=decodeRefundCapacity(raw);
  raw.binding.scope.actorId=id(99);raw.original.attempts[0].requestedMinor='0';
  raw.attempts[0].outcome='DECLINED';raw.attempts.length=0;
  assert.equal(decoded.binding.scope.actorId,id(4));
  assert.equal(decoded.original.attempts[0].requestedMinor,'3000');
  assert.equal(decoded.attempts[0].outcome,'IN_FLIGHT');
  assert.equal(refundCapacitySummary(decoded).reservedMinor,'1');
  for(const row of [decoded.binding,decoded.binding.scope,decoded.original.attempts,
    decoded.attempts,decoded.attempts[0]])assert.equal(Object.isFrozen(row),true);
  const hidden={...binding};Object.defineProperty(hidden,'approved',{value:true});
  const symbol={...binding,[Symbol('approved')]:true};
  const inherited=Object.assign(Object.create({approved:true}),binding);
  for(const value of [hidden,symbol,inherited])assert.throws(()=>decodeOriginalSaleBinding(value));
  assert.deepEqual(decodeOriginalSaleBinding(Object.assign(Object.create(null),binding)),decoded.binding);
});

test('cash preview separates received, applied and change after confirmed card tender',()=>{
  const state=confirmedTender(openSplitTender(unit,'10000'),7,'CARD','3000');
  const before=JSON.stringify(state);
  assert.deepEqual(previewCashChange(state,unit,'10000'),{
    receivedMinor:'10000',appliedMinor:'7000',changeMinor:'3000',remainingMinor:'0',
    wouldCoverRemaining:true,financialAuthority:'NONE'});
  assert.deepEqual(previewCashChange(state,unit,'2000'),{
    receivedMinor:'2000',appliedMinor:'2000',changeMinor:'0',remainingMinor:'5000',
    wouldCoverRemaining:false,financialAuthority:'NONE'});
  assert.equal(previewCashChange(state,unit,'7000').changeMinor,'0');
  assert.equal(JSON.stringify(state),before);
  assert.equal(Object.isFrozen(previewCashChange(state,unit,'7000')),true);
  assert.throws(()=>startTender(state,id(8),'CASH',unit,'10000'));
});

test('cash preview denies unresolved or already funded transactions and wrong money units',()=>{
  const freshState=openSplitTender(unit,'10000');
  const pending=startTender(freshState,id(7),'CARD',unit,'1000');
  for(const state of [pending,uncertainTender(pending,id(7)),paid]){
    assert.throws(()=>previewCashChange(state,unit,'10000'));
  }
  for(const amount of ['0','01','-1','10.5','9223372036854775808',10000]){
    assert.throws(()=>previewCashChange(freshState,unit,amount));
  }
  assert.throws(()=>previewCashChange(freshState,{code:'USD',minorDigits:2},'10000'));
  assert.throws(()=>previewCashChange(freshState,{code:'TRY',minorDigits:3},'10000'));
  let exhausted=freshState;
  for(let i=0;i<20;i++){
    exhausted=verifyTender(startTender(exhausted,id(100+i),'CARD',unit,'1'),
      id(100+i),'DECLINED',unit,'0',id(200+i));
  }
  assert.throws(()=>previewCashChange(exhausted,unit,'10000'));
});

test('cash preview retains exact cents beyond Number safe integer without granting authority',()=>{
  const result=previewCashChange(openSplitTender(unit,'9007199254740993'),unit,'9223372036854775807');
  assert.equal(result.appliedMinor,'9007199254740993');
  assert.equal(BigInt(result.changeMinor)+BigInt(result.appliedMinor),9223372036854775807n);
  assert.equal(result.financialAuthority,'NONE');
});
