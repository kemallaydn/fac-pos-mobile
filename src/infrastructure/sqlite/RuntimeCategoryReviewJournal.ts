import {NativeModules, Platform} from 'react-native';
import {isNativeCategoryReviewJournal, type NativeCategoryReviewJournal} from './CategoryReviewJournal';

/** Default debug, release and iOS cannot access a submission journal. No runtime enable switch. */
export function getRuntimeCategoryReviewJournal(): NativeCategoryReviewJournal | undefined {
  if (!__DEV__ || Platform.OS !== 'android') return undefined;
  const port: unknown = NativeModules.FacCategoryReviewJournal;
  return isNativeCategoryReviewJournal(port) ? port : undefined;
}
