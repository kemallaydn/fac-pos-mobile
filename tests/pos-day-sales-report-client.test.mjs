import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient,PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const input={accessToken:'verified-token',merchantId:'47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId:'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',day:'2026-11-24'};
const row={currency:'TRY',minorDigits:2,completedCount:1,pendingCount:0,reconciliationCount:0,
  completedNetMinor:'9223372036854775806',completedTaxMinor:'1',completedGrossMinor:'9223372036854775807',
  completedCashMinor:'0',completedCardMinor:'9223372036854775807',pendingConfirmedMinor:'0',
  reconciliationConfirmedMinor:'0',unresolvedRequestedMinor:'0'};
const body={merchantId:input.merchantId,storeId:input.storeId,day:input.day,zone:'Europe/Istanbul',
  start:'2026-11-23T21:00:00Z',endExclusive:'2026-11-24T21:00:00Z',asOf:'2026-11-24T12:00:00Z',
  basis:'QUOTE_BOUND_RESERVATION_DAY',unboundReservationCount:'0',currencies:[row]};
const client=transport=>createPosApiClient({baseUrl:'https://pos.example.test',transport});
const json=value=>({ok:true,status:200,json:async()=>value});
const invalid=kind=>e=>e instanceof PosApiFailure && e.kind===kind;
test('exact scoped GET preserves max int64 as decimal string',async()=>{
  let call;
  const result=await client(async(url,init)=>{call={url,init};return json(body);}).daySalesReport(input);
  assert.deepEqual(result,body);
  const url=new URL(call.url);
  assert.equal(url.pathname,'/api/v1/reports/day-sales');
  assert.equal(url.searchParams.get('day'),input.day);
  assert.equal(url.searchParams.get('merchantId'),input.merchantId);
  assert.equal(url.searchParams.get('storeId'),input.storeId);
  assert.equal(call.init.method,'GET');
  assert.equal(call.init.body,undefined);
  assert.equal(call.init.headers.Authorization,'Bearer verified-token');
  assert.equal(call.init.headers['Cache-Control'],'no-store');
});
test('rejects foreign scope, malformed amounts, duplicate currency and inconsistent totals',async()=>{
  for(const value of [{...body,storeId:input.merchantId},{...body,day:'2026-11-25'},
    {...body,zone:'UTC'},{...body,start:'2026-11-24T00:00:00Z'},
    {...body,unboundReservationCount:'9223372036854775808'},
    {...body,currencies:[row,row]}, {...body,currencies:[{...row,completedTaxMinor:'2'}]},
    {...body,currencies:[{...row,completedGrossMinor:9223372036854775807}]},
    {...body,currencies:[{...row,pendingConfirmedMinor:'1'}]},
    {...body,currencies:[{...row,providerReference:'secret'}]}]){
    await assert.rejects(client(async()=>json(value)).daySalesReport(input),invalid('INVALID_RESPONSE'));
  }
});
test('invalid calendar day never sends request and forbidden remains forbidden',async()=>{
  let calls=0;
  await assert.rejects(client(async()=>{calls++;return json(body);}).daySalesReport({...input,day:'2026-02-30'}),invalid('CONFIGURATION'));
  assert.equal(calls,0);
  await assert.rejects(client(async()=>({ok:false,status:403,json:async()=>null})).daySalesReport(input),invalid('FORBIDDEN'));
});

const refundRow={currency:'TRY',minorDigits:2,confirmedRefundMinor:'100',refundedCashMinor:'0',
  refundedCardMinor:'100',retainedCompletedMinor:'9223372036854775707',unresolvedRefundRequestedMinor:'20',
  refundReviewSaleCount:1,excludedConfirmedRefundMinor:'0',excludedUnresolvedRefundMinor:'0',excludedReviewSaleCount:0};
const refundBody={sales:body,refunds:[refundRow]};
test('refund GET uses same-snapshot wrapper and exact int64 arithmetic',async()=>{
  let call;
  const result=await client(async(url,init)=>{call={url,init};return json(refundBody);}).daySalesRefundReport(input);
  assert.deepEqual(result,refundBody);
  assert.equal(new URL(call.url).pathname,'/api/v1/reports/day-sales-with-refunds');
  assert.equal(call.init.headers['Cache-Control'],'no-store');
  assert.equal(call.init.method,'GET');
});
test('refund response rejects missing currency, inconsistent totals and missing projection',async()=>{
  for(const value of [body,{...refundBody,refunds:[]},{...refundBody,refunds:[refundRow,refundRow]},
    {...refundBody,refunds:[{...refundRow,currency:'USD'}]},
    {...refundBody,refunds:[{...refundRow,refundedCashMinor:'1'}]},
    {...refundBody,refunds:[{...refundRow,retainedCompletedMinor:'9223372036854775706'}]},
    {...refundBody,refunds:[{...refundRow,refundReviewSaleCount:2}]},
    {...refundBody,refunds:[{...refundRow,excludedConfirmedRefundMinor:'1'}]},
    {...refundBody,refunds:[{...refundRow,unresolvedRefundRequestedMinor:'9223372036854775807'}]}]){
    await assert.rejects(client(async()=>json(value)).daySalesRefundReport(input),invalid('INVALID_RESPONSE'));
  }
});
