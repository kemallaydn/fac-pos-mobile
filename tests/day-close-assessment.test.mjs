import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assessDayClose} from '../src/features/session/dayCloseAssessment.ts';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/day-close.sample.json',import.meta.url),'utf8'));
assert.equal(fixture.classification,'SAMPLE');
const copy=value=>JSON.parse(JSON.stringify(value));
const report=()=>copy(fixture.report);

test('reservation-day review retains every exception and never combines currency totals',()=>{
  const value=assessDayClose(report());
  assert.equal(value.unboundReservationCount,'9007199254740993');
  assert.equal(value.hasReportExceptions,true);
  assert.equal(value.closingAllowed,false);assert.equal(value.financialAuthority,'NONE');
  assert.deepEqual(value.currencies[0],{currency:{code:'TRY',minorDigits:2},exceptions:[
    {kind:'COUNT',code:'PENDING_SALES',count:1},
    {kind:'COUNT',code:'RECONCILIATION_SALES',count:1},
    {kind:'AMOUNT',code:'PENDING_CONFIRMED',minor:'500'},
    {kind:'AMOUNT',code:'RECONCILIATION_CONFIRMED',minor:'700'},
    {kind:'AMOUNT',code:'UNRESOLVED_SALE_REQUESTS',minor:'900'},
    {kind:'AMOUNT',code:'UNRESOLVED_REFUND_REQUESTS',minor:'400'},
    {kind:'COUNT',code:'REFUND_REVIEW_SALES',count:1},
    {kind:'AMOUNT',code:'EXCLUDED_CONFIRMED_REFUNDS',minor:'100'},
    {kind:'AMOUNT',code:'EXCLUDED_UNRESOLVED_REFUNDS',minor:'200'},
    {kind:'COUNT',code:'EXCLUDED_REVIEW_SALES',count:1},
  ]});
  assert.deepEqual(value.currencies[1],{currency:{code:'JPY',minorDigits:0},exceptions:[]});
  assert.equal(Object.hasOwn(value,'totalMinor'),false);
});

test('zero report exceptions and empty cohorts remain observations without closing authority',()=>{
  const source=report();
  source.sales.unboundReservationCount='0';source.sales.currencies=[source.sales.currencies[1]];
  source.refunds=[source.refunds[1]];
  for(const input of [source,{sales:{...source.sales,currencies:[]},refunds:[]}]){
    const value=assessDayClose(input);
    assert.equal(value.hasReportExceptions,false);
    assert.equal(value.closingAllowed,false);assert.equal(value.financialAuthority,'NONE');
  }
});

test('exact int64 amounts and counts cannot be rounded, coerced or silently omitted',()=>{
  const large=report();large.sales.currencies[0].unresolvedRequestedMinor='9223372036854775807';
  assert.equal(assessDayClose(large).currencies[0].exceptions.find(row=>row.code==='UNRESOLVED_SALE_REQUESTS').minor,
    '9223372036854775807');
  for(const invalid of ['01','-1','1.00','9223372036854775808',1,null]){
    const value=report();value.refunds[0].unresolvedRefundRequestedMinor=invalid;
    assert.throws(()=>assessDayClose(value));
  }
  for(const invalid of [-1,201,0.5,'1',NaN,Infinity]){
    const value=report();value.sales.currencies[0].pendingCount=invalid;
    assert.throws(()=>assessDayClose(value));
  }
  const missing=report();delete missing.refunds[0].excludedReviewSaleCount;
  assert.throws(()=>assessDayClose(missing));
  const invalidUnbound=report();invalidUnbound.sales.unboundReservationCount='9223372036854775808';
  assert.throws(()=>assessDayClose(invalidUnbound));
});

test('currency pairing, scale and bounded row counts cannot collapse separate report groups',()=>{
  for(const mutate of [
    value=>{value.refunds.pop();},
    value=>{value.refunds[0].minorDigits=3;},
    value=>{value.refunds[1]=value.refunds[0];},
    value=>{value.sales.currencies[1]=value.sales.currencies[0];},
    value=>{value.sales.currencies[0].minorDigits=4;},
    value=>{value.sales.currencies[0].completedCount=200;},
    value=>{value.refunds[0].refundReviewSaleCount=2;},
  ]){const value=report();mutate(value);assert.throws(()=>assessDayClose(value));}
  const scales=report();scales.sales.currencies[1].currency='TRY';scales.refunds[1].currency='TRY';
  const value=assessDayClose(scales);
  assert.deepEqual(value.currencies.map(row=>row.currency),[{code:'TRY',minorDigits:2},{code:'TRY',minorDigits:0}]);
});

test('getter and sparse snapshot fields are rejected without executing untrusted accessors',()=>{
  let reads=0;
  const getter=report();
  Object.defineProperty(getter.refunds[0],'excludedConfirmedRefundMinor',{get(){reads++;return '0';}});
  assert.throws(()=>assessDayClose(getter));assert.equal(reads,0);
  const sparse=report();delete sparse.sales.currencies[0];
  assert.throws(()=>assessDayClose(sparse));
  const hidden=report();Object.defineProperty(hidden.sales,'extra',{value:true});
  assert.throws(()=>assessDayClose(hidden));
});

test('the review owns immutable exception records and does not change caller or report totals',()=>{
  const source=report(),before=copy(source),value=assessDayClose(source);
  assert.deepEqual(source,before);
  source.refunds[0].unresolvedRefundRequestedMinor='0';source.sales.currencies.length=0;
  assert.equal(value.currencies[0].exceptions.find(row=>row.code==='UNRESOLVED_REFUND_REQUESTS').minor,'400');
  for(const row of [value,value.currencies,value.currencies[0],value.currencies[0].currency,
    value.currencies[0].exceptions,value.currencies[0].exceptions[0]])assert.equal(Object.isFrozen(row),true);
});
