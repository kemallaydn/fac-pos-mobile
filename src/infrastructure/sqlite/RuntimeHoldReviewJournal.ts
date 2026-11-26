import {NativeModules,Platform} from 'react-native';
import type {NativeHoldJournal} from './HoldReviewJournal';

/** The module exists only in explicitly enabled debug builds. No runtime toggle. */
export function getRuntimeHoldReviewJournal():NativeHoldJournal|undefined {
  if(!__DEV__||Platform.OS!=='android')return undefined;
  const native=NativeModules.FacHoldReviewJournal as (NativeHoldJournal & {submissionEnabled?:unknown})|undefined;
  if(native?.submissionEnabled!==true||typeof native.pending!=='function'||
      typeof native.prepare!=='function'||typeof native.observe!=='function')return undefined;
  return native;
}
