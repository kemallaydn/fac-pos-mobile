import {NativeModules, Platform} from 'react-native';
import {getRuntimeCategoryReviewJournal} from '../src/infrastructure/sqlite/RuntimeCategoryReviewJournal';

const originalOS = Object.getOwnPropertyDescriptor(Platform, 'OS')!;
const originalDebug = __DEV__;
const originalNative = NativeModules.FacCategoryReviewJournal;
const native = {submissionEnabled: true, pending: jest.fn(), prepare: jest.fn(), observe: jest.fn()};

beforeEach(() => {
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});
  Reflect.set(globalThis, '__DEV__', true);
  NativeModules.FacCategoryReviewJournal = native;
});
afterEach(() => {
  Object.defineProperty(Platform, 'OS', originalOS);
  Reflect.set(globalThis, '__DEV__', originalDebug);
  NativeModules.FacCategoryReviewJournal = originalNative;
});

test('only an explicitly opted-in complete native Android debug port is admitted', () => {
  expect(getRuntimeCategoryReviewJournal()).toBe(native);
  expect(native.pending).not.toHaveBeenCalled();
  expect(native.prepare).not.toHaveBeenCalled();
  expect(native.observe).not.toHaveBeenCalled();
});

test.each([
  undefined, null, {}, {...native, submissionEnabled: false},
  {...native, submissionEnabled: 'true'}, {...native, pending: undefined},
  {...native, prepare: undefined}, {...native, observe: undefined},
])('missing, disabled or incomplete runtime port fails closed %#', candidate => {
  NativeModules.FacCategoryReviewJournal = candidate;
  expect(getRuntimeCategoryReviewJournal()).toBeUndefined();
});

test('release and non-Android builds cannot expose the journal even when native reports enabled', () => {
  Reflect.set(globalThis, '__DEV__', false);
  expect(getRuntimeCategoryReviewJournal()).toBeUndefined();
  Reflect.set(globalThis, '__DEV__', true);
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
  expect(getRuntimeCategoryReviewJournal()).toBeUndefined();
});

test('native replacement or revocation is checked on every lookup, never cached', () => {
  expect(getRuntimeCategoryReviewJournal()).toBe(native);
  NativeModules.FacCategoryReviewJournal = undefined;
  expect(getRuntimeCategoryReviewJournal()).toBeUndefined();
  const replacement = {...native, pending: jest.fn()};
  NativeModules.FacCategoryReviewJournal = replacement;
  expect(getRuntimeCategoryReviewJournal()).toBe(replacement);
  NativeModules.FacCategoryReviewJournal = {...replacement, submissionEnabled: false};
  expect(getRuntimeCategoryReviewJournal()).toBeUndefined();
});
