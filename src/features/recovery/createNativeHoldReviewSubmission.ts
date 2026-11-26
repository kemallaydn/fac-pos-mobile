import {createHoldReviewSubmission} from './createHoldReviewSubmission';
import {createHoldReviewJournal,type NativeHoldJournal} from '../../infrastructure/sqlite/HoldReviewJournal';
import type {createPosApiClient} from '../../infrastructure/http/PosApiClient';

type Client=Pick<ReturnType<typeof createPosApiClient>,'context'|'saleRecoveryReconciliation'|
  'saleRecoveryEvidence'|'submitSaleRecoveryReview'|'saleRecoveryReviewStatus'>;
type Dependencies=Readonly<{getNative:()=>NativeHoldJournal|undefined;
  clientForOrigin:(origin:string)=>Client;isCurrent:()=>boolean}>;

/**
 * The gated Android UI supplies the current scope, selection and foreground guard.
 * No fallback to volatile memory or another journal; native availability is explicit.
 */
export function createNativeHoldReviewSubmission(deps:Dependencies){
  return createHoldReviewSubmission({clientForOrigin:deps.clientForOrigin,
    journal:createHoldReviewJournal(deps.getNative),isCurrent:deps.isCurrent});
}

