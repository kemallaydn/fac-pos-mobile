import {createHoldReviewSubmission} from './createHoldReviewSubmission';
import {createHoldReviewJournal,type NativeHoldJournal} from '../../infrastructure/sqlite/HoldReviewJournal';
import type {createPosApiClient} from '../../infrastructure/http/PosApiClient';

type Client=Pick<ReturnType<typeof createPosApiClient>,'context'|'saleRecoveryReconciliation'|
  'saleRecoveryEvidence'|'submitSaleRecoveryReview'|'saleRecoveryReviewStatus'>;
type Dependencies=Readonly<{getNative:()=>NativeHoldJournal|undefined;
  clientForOrigin:(origin:string)=>Client;isCurrent:()=>boolean}>;

/**
 * Staged composition root, no runtime caller. A trusted future UI must supply
 * the current scope/foreground guard and register the native package only after
 * verification. No fallback to volatile memory or another journal.
 */
export function createNativeHoldReviewSubmission(deps:Dependencies){
  return createHoldReviewSubmission({clientForOrigin:deps.clientForOrigin,
    journal:createHoldReviewJournal(deps.getNative),isCurrent:deps.isCurrent});
}
