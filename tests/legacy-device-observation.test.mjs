import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {characterizeLegacyObservation} from '../src/integrations/legacy/legacyDeviceObservation.ts';
import {createUnavailableDeviceAdapter} from '../src/integrations/devices/deviceAdapters.ts';

const fixtures=JSON.parse(readFileSync(new URL('./fixtures/legacy-device-status.sample.json',import.meta.url),'utf8'));
assert.equal(fixtures.classification,'SAMPLE');
for(const sample of fixtures.cases){
  test(sample.name,()=>{
    const before=JSON.stringify(sample.reply);
    const result=characterizeLegacyObservation(sample.protocol,sample.reply,sample.expectedMinor);
    assert.equal(result.signal,sample.expectedSignal);
    assert.equal(result.reason,sample.expectedReason);
    assert.equal(result.financialAuthority,'NONE');
    assert.equal(result.disposition,'HOLD');
    assert.equal(result.retryAllowed,false);
    assert.equal(Object.isFrozen(result),true);
    assert.equal(JSON.stringify(sample.reply),before);
    assert.deepEqual(Object.keys(result).sort(),
      ['protocol','signal','reason','financialAuthority','disposition','retryAllowed'].sort());
  });
}

test('malformed, coercible, conflicting and extra-sensitive native projections fail closed',()=>{
  const valid={respcode:'00',amount:'100'};
  const values=[null,true,'{"respcode":"00","amount":"100"}',[],
    {respcode:0,amount:'100'}, {...valid,partialApproval:true},{...valid,transactionStatus:false},
    {...valid,cardNumber:'SAMPLE-SENSITIVE'},{...valid,token:'SAMPLE-SENSITIVE'},
    Object.create(valid),Object.assign(Object.create({respcode:'00'}),{amount:'100'})];
  for(const body of values){
    const result=characterizeLegacyObservation('TECHPOS_SALE',{kind:'RESPONSE',body},'100');
    assert.equal(result.signal,'UNKNOWN');
    assert.equal(JSON.stringify(result).includes('SAMPLE-SENSITIVE'),false);
    assert.equal(result.retryAllowed,false);
  }
});

test('unsafe or malformed amount representations never gain a success pattern',()=>{
  for(const amount of [0,-1,1.5,9007199254740992,'0','-1','1.0','01','1e2','1,00',
    '9223372036854775808',null,true]){
    const result=characterizeLegacyObservation('TECHPOS_SALE',
      {kind:'RESPONSE',body:{respcode:'00',amount}},'100');
    assert.equal(result.signal,'UNKNOWN');
  }
  for(const amount of ['1','1.0','01.00','1.001','1e2','1,00',1,true]){
    assert.equal(characterizeLegacyObservation('SOFTPOS_SALE',{kind:'RESPONSE',body:{
      transactionStatus:true,posDetailedInfo:{amount}}},'100').signal,'UNKNOWN');
  }
  const maximum='9223372036854775807';
  assert.equal(characterizeLegacyObservation('TECHPOS_SALE',
    {kind:'RESPONSE',body:{respcode:'00',amount:maximum}},maximum).signal,'SUCCESS_PATTERN');
});

test('getter failures, unsupported protocols and concealed fields do not escape or echo input',()=>{
  const body={amount:'100'};
  Object.defineProperty(body,'respcode',{enumerable:true,get(){throw new Error('SAMPLE-SENSITIVE');}});
  assert.equal(characterizeLegacyObservation('TECHPOS_SALE',{kind:'RESPONSE',body},'100').signal,'UNKNOWN');
  const hidden={respcode:'00',amount:'100'};
  Object.defineProperty(hidden,'partialApproval',{value:true,enumerable:false});
  assert.equal(characterizeLegacyObservation('TECHPOS_SALE',{kind:'RESPONSE',body:hidden},'100').signal,'UNKNOWN');
  const unknown=characterizeLegacyObservation('SAMPLE-SENSITIVE',{kind:'RESPONSE',body:{}},'100');
  assert.equal(unknown.protocol,'UNSUPPORTED');
  assert.equal(JSON.stringify(unknown).includes('SAMPLE-SENSITIVE'),false);
});

test('response bodies cannot turn timeout or disconnect into a final outcome',()=>{
  for(const kind of ['TIMEOUT','DISCONNECTED','UNAVAILABLE']){
    assert.equal(characterizeLegacyObservation('PAYMENT_STATUS',{
      kind,body:{processStatus:'SUCCESSFUL'},
    }).signal,'UNKNOWN');
  }
});

test('all real device capabilities stay unavailable regardless of IDs or successful patterns',async()=>{
  for(const vendor of ['TECHPOS','PROFILO','SOFTPOS']){
    const adapter=createUnavailableDeviceAdapter(vendor);
    assert.equal(Object.isFrozen(adapter),true);
    assert.equal(Object.isFrozen(adapter.capabilities),true);
    for(const capability of adapter.capabilities){
      assert.equal(capability.availability,'UNAVAILABLE');
      assert.equal(Object.isFrozen(capability),true);
      assert.equal(Object.isFrozen(capability.blockers),true);
    }
    // These deliberately meaningless values must never become an admission switch.
    const request={enabled:true,verified:true,bindingId:'00000000-0000-0000-0000-000000000001',
      receiptId:'00000000-0000-0000-0000-000000000002',printRequestId:'00000000-0000-0000-0000-000000000003'};
    const results=await Promise.all([adapter.paymentStatus.queryExistingPayment(request),
      adapter.receiptStatus.queryExistingReceipt(request),adapter.receiptPrint.printOnce(request),
      adapter.receiptPrint.printOnce(request)]);
    for(const result of results)assert.deepEqual(result,{kind:'UNAVAILABLE',
      reason:'CERTIFIED_ADAPTER_NOT_INSTALLED',disposition:'HOLD',retryAllowed:false});
    for(const prohibited of ['charge','refund','cancel','retry','reprint','register','enable']){
      assert.equal(prohibited in adapter,false);
    }
  }
  assert.throws(()=>createUnavailableDeviceAdapter('OTHER'),/Unsupported device adapter/);
});
