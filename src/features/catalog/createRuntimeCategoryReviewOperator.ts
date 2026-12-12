import {canonicalPosApiOrigin, createPosApiClient,
  type InternalCategoryReviewReadiness} from '../../infrastructure/http/PosApiClient';
import {createCategoryReviewJournal,
  type NativeCategoryReviewJournal} from '../../infrastructure/sqlite/CategoryReviewJournal';
import {getRuntimeCategoryReviewJournal} from '../../infrastructure/sqlite/RuntimeCategoryReviewJournal';
import type {CategoryReviewOperatorRuntime} from './InternalCategoryReviewSubmissionPanel';
import type {CategoryReviewScope, CategoryReviewTarget, PendingCategoryReview}
  from './createCategoryReviewSubmission';

/** An absent, revoked or throwing native module is not an available journal. */
export function currentCategoryReviewNative(): NativeCategoryReviewJournal | undefined {
  try {
    return getRuntimeCategoryReviewJournal();
  } catch {
    return undefined;
  }
}

/**
 * Pin the actual native module identity for this runtime. Never silently switch
 * the journal during an outstanding request. The panel/coordinator recheck this
 * gate, current OWNER and foreground scope at their own async boundaries.
 * Constructing the runtime itself performs no database or network operation.
 */
export function createRuntimeCategoryReviewOperator(
    port: NativeCategoryReviewJournal): CategoryReviewOperatorRuntime {
  // Once a loss of admission is observed, a stale runtime cannot be revived
  // even if the same native object later reappears. A fresh composition is required.
  let revoked = false;
  const available = () => {
    if (!revoked && (port === undefined || currentCategoryReviewNative() !== port)) {
      revoked = true;
    }
    return !revoked;
  };
  const requireAvailable = () => {
    if (!available()) throw new Error('Category review runtime unavailable');
  };
  const adapter = createCategoryReviewJournal(() => available() ? port : undefined);
  const journal: CategoryReviewOperatorRuntime['journal'] = Object.freeze({
    async pending(scope: CategoryReviewScope) {
      requireAvailable();
      const result = await adapter.pending(scope);
      requireAvailable();
      return result;
    },
    async prepare(scope: CategoryReviewScope, target: CategoryReviewTarget) {
      requireAvailable();
      const result = await adapter.prepare(scope, target);
      requireAvailable();
      return result;
    },
    async observe(scope: CategoryReviewScope, pending: PendingCategoryReview) {
      requireAvailable();
      await adapter.observe(scope, pending);
      requireAvailable();
    },
  });
  return Object.freeze({
    available,
    journal,
    async readReadiness({baseUrl, accessToken, merchantId, storeId, categoryId}:
        Parameters<CategoryReviewOperatorRuntime['readReadiness']>[0]):
        Promise<InternalCategoryReviewReadiness> {
      requireAvailable();
      const origin = canonicalPosApiOrigin(baseUrl);
      const client = createPosApiClient({baseUrl: origin, timeoutMs: 8000});
      requireAvailable();
      const evidence = await client.getInternalCategoryReviewReadiness({
        accessToken, merchantId, storeId, categoryId,
      });
      requireAvailable();
      return evidence;
    },
  });
}
