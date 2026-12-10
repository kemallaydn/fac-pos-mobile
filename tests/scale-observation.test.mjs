import test from 'node:test';
import assert from 'node:assert/strict';
import {characterizeScaleObservation,readScaleObservation,unavailableScalePort} from '../src/integrations/devices/scaleObservation.ts';

const sample=kilograms=>({kind:'READ',unit:'KG',kilograms});
const expectUnknown=(value,reason)=>assert.deepEqual(value,{
  kind:'UNKNOWN',reason,quantityAuthority:'NONE',retryAllowed:false,
});

test('normalized positive kg observations retain exact grams, never quantity authority',()=>{
  for(const [kg,grams] of [['0.001','1'],['1.025','1025'],['2.5','2500'],['3','3000'],
    ['9223372036854775.807','9223372036854775807']]){
    const result=characterizeScaleObservation(sample(kg));
    assert.deepEqual(result,{kind:'OBSERVED',grams,quantityAuthority:'NONE',retryAllowed:false});
    assert.ok(Object.isFrozen(result));
  }
});
test('malformed, zero, overprecision, overflow, wrong units and raw frames are not observations',()=>{
  for(const value of ['0','0.000','-1','1.0001','1e3','01','1,5','1.',' 1','9223372036854775.808',1.025]){
    expectUnknown(characterizeScaleObservation(sample(value)),'MALFORMED');
  }
  for(const value of [null,'1.025',{...sample('1'),unit:'G'},{...sample('1'),extra:true}]){
    expectUnknown(characterizeScaleObservation(value),'MALFORMED');
  }
  let called=0;
  const accessor={kind:'READ',unit:'KG',get kilograms(){called++;return '1';}};
  expectUnknown(characterizeScaleObservation(accessor),'MALFORMED');
  assert.equal(called,0);
});
test('shipped port unavailable; disconnect and rejected read are distinct; no retries',async()=>{
  expectUnknown(await readScaleObservation(unavailableScalePort),'UNAVAILABLE');
  let calls=0;
  expectUnknown(await readScaleObservation({readOnce:async()=>{calls++;return {kind:'DISCONNECTED'};}}),'DISCONNECTED');
  assert.equal(calls,1);
  expectUnknown(await readScaleObservation({readOnce:async()=>{throw Error('private device text');}}),'ERROR');
});
test('deadline aborts noncooperative read; late result cannot replace timeout',async()=>{
  let signal,finish,calls=0;
  const result=await readScaleObservation({readOnce:s=>{signal=s;calls++;return new Promise(resolve=>{finish=resolve;});}},undefined,10);
  expectUnknown(result,'TIMEOUT');
  assert.equal(signal.aborted,true);assert.equal(calls,1);
  finish(sample('2'));await Promise.resolve();
  expectUnknown(result,'TIMEOUT');
});
test('caller cancellation aborts only this read and late rejection is handled',async()=>{
  const caller=new AbortController();let signal,fail;
  const waiting=readScaleObservation({readOnce:s=>{signal=s;return new Promise((_,reject)=>{fail=reject;});}},caller.signal,1000);
  await Promise.resolve();caller.abort();
  expectUnknown(await waiting,'CANCELLED');assert.equal(signal.aborted,true);
  fail(Error('late'));await Promise.resolve();
  let calls=0;
  expectUnknown(await readScaleObservation({readOnce:async()=>{calls++;return sample('1');}},caller.signal),'CANCELLED');
  assert.equal(calls,0);
});
test('successful observation also releases port resources; invalid deadline never starts a read',async()=>{
  let calls=0,signal;
  const port={readOnce:async s=>{calls++;signal=s;return sample('1.25');}};
  assert.equal((await readScaleObservation(port)).grams,'1250');assert.equal(signal.aborted,true);
  expectUnknown(await readScaleObservation(port,undefined,30001),'MALFORMED');
  assert.equal(calls,1);
});
