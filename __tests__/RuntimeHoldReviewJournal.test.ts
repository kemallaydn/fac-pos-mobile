import {NativeModules,Platform} from 'react-native';
import {getRuntimeHoldReviewJournal} from '../src/infrastructure/sqlite/RuntimeHoldReviewJournal';

const originalOS=Object.getOwnPropertyDescriptor(Platform,'OS')!;
const originalDebug=__DEV__;
const originalNative=NativeModules.FacHoldReviewJournal;
const native={submissionEnabled:true,pending:jest.fn(),prepare:jest.fn(),observe:jest.fn()};
beforeEach(()=>{
  Object.defineProperty(Platform,'OS',{configurable:true,value:'android'});
  Reflect.set(globalThis,'__DEV__',true);
  NativeModules.FacHoldReviewJournal=native;
});
afterEach(()=>{
  Object.defineProperty(Platform,'OS',originalOS);
  Reflect.set(globalThis,'__DEV__',originalDebug);
  NativeModules.FacHoldReviewJournal=originalNative;
});

test('only an explicitly enabled complete Android debug journal is admitted',()=>{
  expect(getRuntimeHoldReviewJournal()).toBe(native);
  for(const candidate of [undefined,{}, {...native,submissionEnabled:false},
    {...native,submissionEnabled:'true'}, {...native,observe:undefined}]){
    NativeModules.FacHoldReviewJournal=candidate;
    expect(getRuntimeHoldReviewJournal()).toBeUndefined();
  }
});

test('release JavaScript and non-Android platforms cannot expose a mutation port',()=>{
  Reflect.set(globalThis,'__DEV__',false);
  expect(getRuntimeHoldReviewJournal()).toBeUndefined();
  Reflect.set(globalThis,'__DEV__',true);
  Object.defineProperty(Platform,'OS',{configurable:true,value:'ios'});
  expect(getRuntimeHoldReviewJournal()).toBeUndefined();
});
