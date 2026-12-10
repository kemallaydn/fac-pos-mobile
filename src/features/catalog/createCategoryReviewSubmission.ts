import {
  canonicalPosApiOrigin, type createPosApiClient,
  type InternalCategoryReviewEvidence, type InternalCategoryReviewSubmission,
  type InternalCategoryReviewSubmissionReceipt,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

export type CategoryReviewScope = Readonly<{
  origin: string; actorId: string; merchantId: string; storeId: string;
}>;
export type CategoryReviewTarget = Readonly<{
  categoryId: string; expectedVersion: string; decision: InternalCategoryReviewEvidence['decision'];
}>;
export type PendingCategoryReview = CategoryReviewTarget & Readonly<{requestId: string}>;
export type CategoryReviewJournal = Readonly<{
  pending(scope: CategoryReviewScope): Promise<PendingCategoryReview | null>;
  prepare(scope: CategoryReviewScope, target: CategoryReviewTarget): Promise<PendingCategoryReview>;
  observe(scope: CategoryReviewScope, pending: PendingCategoryReview): Promise<void>;
}>;
type Input = Readonly<{
  baseUrl: string; session: PosSessionSnapshot; merchantId: string; storeId: string;
}>;
type SubmitInput = Input & Readonly<{target: CategoryReviewTarget; confirmed: boolean}>;
type Client = Pick<ReturnType<typeof createPosApiClient>,
  'context' | 'listInternalCategoryOwnerReviews' | 'submitInternalCategoryOwnerReview' |
  'getInternalCategoryReviewReadiness'> &
  Readonly<{
    getOwnInternalCategoryReviewReceipt(input: InternalCategoryReviewSubmission):
      Promise<InternalCategoryReviewEvidence>;
  }>;
type Dependencies = Readonly<{
  clientForOrigin(origin: string): Client;
  journal: CategoryReviewJournal;
  /** Must be tied to a foreground, mounted, original session and rendered intent. */
  isCurrent(): boolean;
}>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function id(value: string): string {
  if (typeof value !== 'string' || value.length !== 36 || !UUID.test(value)) {
    throw new Error('Invalid category review identity');
  }
  return value.toLowerCase();
}

function targetOf(value: CategoryReviewTarget): CategoryReviewTarget {
  if (!value || typeof value.expectedVersion !== 'string' ||
      !/^(0|[1-9][0-9]{0,11})$/.test(value.expectedVersion) ||
      String(Number(value.expectedVersion)) !== value.expectedVersion ||
      (value.decision !== 'READY_FOR_FURTHER_VERIFICATION' &&
       value.decision !== 'NEEDS_REVISION')) {
    throw new Error('Invalid category review target');
  }
  return Object.freeze({categoryId: id(value.categoryId),
    expectedVersion: value.expectedVersion, decision: value.decision});
}

function pendingOf(value: PendingCategoryReview): PendingCategoryReview {
  if (!value || Object.keys(value).length !== 4 ||
      typeof value.requestId !== 'string' || value.requestId.length !== 36 ||
      !UUID4.test(value.requestId)) {
    throw new Error('Invalid category review intent');
  }
  return Object.freeze({...targetOf(value), requestId: id(value.requestId)});
}

function sameTarget(a: CategoryReviewTarget, b: CategoryReviewTarget): boolean {
  return a.categoryId === b.categoryId && a.expectedVersion === b.expectedVersion &&
    a.decision === b.decision;
}

function owner(session: PosSessionSnapshot, scope: CategoryReviewScope): boolean {
  return sessionHasValidScope(session) && id(session.user.id) === scope.actorId &&
    session.context.merchants.some(merchant => id(merchant.id) === scope.merchantId &&
      merchant.role === 'OWNER' && merchant.stores.some(store => id(store.id) === scope.storeId));
}

function exactEvidence(value: InternalCategoryReviewEvidence, scope: CategoryReviewScope,
    pending: PendingCategoryReview): InternalCategoryReviewEvidence {
  if (!value || Object.keys(value).length !== 8 ||
      id(value.requestId) !== pending.requestId || id(value.merchantId) !== scope.merchantId ||
      id(value.storeId) !== scope.storeId || id(value.categoryId) !== pending.categoryId ||
      value.version !== String(Number(pending.expectedVersion) + 1) ||
      value.decision !== pending.decision || value.status !== 'REVIEW_ONLY_UNVERIFIED' ||
      typeof value.recordedAt !== 'string' || !Number.isFinite(Date.parse(value.recordedAt))) {
    throw new Error('Category review evidence mismatch');
  }
  return Object.freeze({requestId: pending.requestId, merchantId: scope.merchantId,
    storeId: scope.storeId, categoryId: pending.categoryId, version: value.version,
    decision: pending.decision, status: 'REVIEW_ONLY_UNVERIFIED', recordedAt: value.recordedAt});
}

/**
 * Dormant coordinator. Explicitly injected journal and authenticated client only.
 * No automatic request, generated JS identity, UI/native registration or approval.
 * Even a successful POST cannot resolve the durable obligation.
 */
export function createCategoryReviewSubmission(deps: Dependencies) {
  let busy = false;
  let blocked = false;
  let boundScope: string | undefined;

  function begin() {
    if (busy) throw new Error('Category review already in progress');
    busy = true;
  }

  function environment(input: Input) {
    const {session} = input;
    const scope = Object.freeze({origin: canonicalPosApiOrigin(input.baseUrl),
      actorId: id(session.user.id), merchantId: id(input.merchantId), storeId: id(input.storeId)});
    const accessToken = session.accessToken;
    const expiry = session.accessTokenExpiresAt;
    const context = session.context;
    const current = () => {
      if (!deps.isCurrent() || input.session !== session || session.accessToken !== accessToken ||
          session.accessTokenExpiresAt !== expiry || session.context !== context ||
          canonicalPosApiOrigin(input.baseUrl) !== scope.origin ||
          id(input.merchantId) !== scope.merchantId || id(input.storeId) !== scope.storeId ||
          !owner(session, scope)) {
        throw new Error('Category review scope unavailable');
      }
    };
    current();
    const key = JSON.stringify(scope);
    if (boundScope !== undefined && boundScope !== key) {
      throw new Error('Category review coordinator scope changed');
    }
    boundScope = key;
    const client = deps.clientForOrigin(scope.origin);
    const verifyOwner = async () => {
      current();
      const verified = await client.context(accessToken);
      current();
      if (!owner({...session, context: verified}, scope)) {
        throw new Error('Category review scope unavailable');
      }
    };
    const query = (pending: PendingCategoryReview): InternalCategoryReviewSubmission => ({
      accessToken, merchantId: scope.merchantId, storeId: scope.storeId, ...pending,
    });
    const readPending = async () => {
      try {
        current();
        const value = await deps.journal.pending(scope);
        if (value !== null) blocked = true;
        current();
        return value === null ? null : pendingOf(value);
      } catch (error) {
        blocked = true;
        throw error;
      }
    };
    return {scope, accessToken, client, current, verifyOwner, query, readPending};
  }

  return {
    isBlocked: () => blocked,
    async submit(input: SubmitInput): Promise<InternalCategoryReviewSubmissionReceipt> {
      if (blocked) throw new Error('Category review recovery required');
      begin();
      try {
        if (input.confirmed !== true) throw new Error('Explicit category review confirmation required');
        const target = targetOf(input.target);
        const {scope, accessToken, client, current, verifyOwner, query, readPending} = environment(input);
        await verifyOwner();
        if (await readPending() !== null) throw new Error('Category review recovery required');
        current();
        const page = await client.listInternalCategoryOwnerReviews({
          accessToken, merchantId: scope.merchantId, storeId: scope.storeId,
          categoryId: target.categoryId, page: 0, limit: 1,
        });
        current();
        if (id(page.merchantId) !== scope.merchantId || id(page.storeId) !== scope.storeId ||
            id(page.categoryId) !== target.categoryId ||
            page.categoryStatus !== 'PROPOSED_UNVERIFIED' || page.page !== 0 || page.limit !== 1 ||
            !Array.isArray(page.reviews) || page.reviews.length > 1 ||
            typeof page.hasNext !== 'boolean' || (page.hasNext && page.reviews.length !== 1)) {
          throw new Error('Category review version unavailable');
        }
        const latest = page.reviews[0];
        if (page.reviews.length === 1 && !latest) throw new Error('Category review version unavailable');
        if (latest && (id(latest.merchantId) !== scope.merchantId ||
            id(latest.categoryId) !== target.categoryId || latest.status !== 'REVIEW_ONLY_UNVERIFIED' ||
            !/^[1-9][0-9]{0,12}$/.test(latest.version) ||
            Number(latest.version) > 1_000_000_000_000)) {
          throw new Error('Category review version unavailable');
        }
        if ((latest?.version ?? '0') !== target.expectedVersion) {
          throw new Error('Category review version changed');
        }
        await verifyOwner();
        current();
        // History is not maker-checker eligibility. Only the server's independent
        // OWNER preflight for this exact category can precede durable preparation.
        const readiness = await client.getInternalCategoryReviewReadiness({
          accessToken, merchantId: scope.merchantId, storeId: scope.storeId,
          categoryId: target.categoryId,
        });
        current();
        if (!readiness || Object.keys(readiness).length !== 5 ||
            id(readiness.merchantId) !== scope.merchantId ||
            id(readiness.storeId) !== scope.storeId ||
            id(readiness.categoryId) !== target.categoryId ||
            readiness.expectedVersion !== target.expectedVersion ||
            readiness.status !== 'REVIEW_ONLY_UNVERIFIED') {
          throw new Error('Independent category review readiness unavailable');
        }
        // Latch before any durable write. A lost write response is not failure.
        blocked = true;
        const prepared = pendingOf(await deps.journal.prepare(scope, target));
        current();
        if (!sameTarget(prepared, target)) throw new Error('Category review target mismatch');
        const stored = await readPending();
        if (!stored || !sameTarget(stored, prepared) || stored.requestId !== prepared.requestId) {
          throw new Error('Category review intent not verified');
        }
        await verifyOwner();
        current();
        const receipt = await client.submitInternalCategoryOwnerReview(query(prepared));
        current();
        if (!receipt || Object.keys(receipt).length !== 2 || typeof receipt.replayed !== 'boolean') {
          throw new Error('Category review receipt unavailable');
        }
        // Never observe the journal from the POST response, even on success.
        return {review: exactEvidence(receipt.review, scope, prepared), replayed: receipt.replayed};
      } finally {
        busy = false;
      }
    },
    async recover(input: Input): Promise<InternalCategoryReviewEvidence | null> {
      begin();
      try {
        const {scope, client, current, verifyOwner, query, readPending} = environment(input);
        await verifyOwner();
        const pending = await readPending();
        current();
        if (pending === null) {
          if (blocked) throw new Error('Category review obligation unavailable');
          return null;
        }
        const evidence = exactEvidence(await client.getOwnInternalCategoryReviewReceipt(query(pending)),
          scope, pending);
        current();
        await verifyOwner();
        current();
        await deps.journal.observe(scope, pending);
        current();
        // A remaining or unreadable intent cannot clear the latch.
        if (await readPending() !== null) throw new Error('Category review observation unavailable');
        current();
        blocked = false;
        return evidence;
      } finally {
        busy = false;
      }
    },
  };
}
