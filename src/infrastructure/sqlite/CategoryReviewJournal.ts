import {canonicalPosApiOrigin, type InternalCategoryReviewEvidence} from '../http/PosApiClient';

type Scope = Readonly<{origin: string; actorId: string; merchantId: string; storeId: string}>;
type Target = Readonly<{categoryId: string; expectedVersion: string;
  decision: InternalCategoryReviewEvidence['decision']}>;
type Pending = Target & Readonly<{requestId: string}>;
type ScopeArgs = [string, string, string, string];
type TargetArgs = [string, string, string];
export type NativeCategoryReviewJournal = Readonly<{
  submissionEnabled: boolean;
  pending(...args: ScopeArgs): Promise<unknown>;
  prepare(...args: [...ScopeArgs, ...TargetArgs]): Promise<unknown>;
  observe(...args: [...ScopeArgs, ...TargetArgs, string]): Promise<unknown>;
}>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function id(value: unknown): string {
  if (typeof value !== 'string' || value.length !== 36 || !UUID.test(value)) {
    throw new Error('Invalid category review identity');
  }
  return value;
}
function requestId(value: unknown): string {
  const canonical = id(value);
  if (!UUID4.test(canonical)) throw new Error('Invalid category review request identity');
  return canonical;
}
function scopeArgs(scope: Scope): ScopeArgs {
  const origin = canonicalPosApiOrigin(scope.origin);
  if (origin !== scope.origin) throw new Error('Invalid category review origin');
  return [origin, id(scope.actorId), id(scope.merchantId), id(scope.storeId)];
}
function targetArgs(target: Target): TargetArgs {
  const {categoryId, expectedVersion, decision} = target;
  if (typeof expectedVersion !== 'string' || !/^(0|[1-9][0-9]{0,11})$/.test(expectedVersion) ||
      String(Number(expectedVersion)) !== expectedVersion ||
      (decision !== 'READY_FOR_FURTHER_VERIFICATION' && decision !== 'NEEDS_REVISION')) {
    throw new Error('Invalid category review target');
  }
  return [id(categoryId), expectedVersion, decision];
}
function decodePending(value: unknown): Pending {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 4 ||
      !['categoryId', 'expectedVersion', 'decision', 'requestId'].every(
        key => Object.prototype.hasOwnProperty.call(value, key))) {
    throw new Error('Invalid category review intent');
  }
  const row = value as Pending;
  const [categoryId, expectedVersion] = targetArgs(row);
  return Object.freeze({categoryId, expectedVersion, decision: row.decision,
    requestId: requestId(row.requestId)});
}
export function isNativeCategoryReviewJournal(value: unknown): value is NativeCategoryReviewJournal {
  if (!value || typeof value !== 'object') return false;
  const port = value as Partial<NativeCategoryReviewJournal>;
  return port.submissionEnabled === true && typeof port.pending === 'function' &&
    typeof port.prepare === 'function' && typeof port.observe === 'function';
}

/** No fallback or generated JS identity. An unavailable native port is not an empty journal. */
export function createCategoryReviewJournal(getNative: () => NativeCategoryReviewJournal | undefined) {
  function native() {
    const port = getNative();
    if (!isNativeCategoryReviewJournal(port)) throw new Error('Category review journal unavailable');
    return port;
  }
  return {
    async pending(scope: Scope): Promise<Pending | null> {
      const result = await native().pending(...scopeArgs(scope));
      return result === null ? null : decodePending(result);
    },
    async prepare(scope: Scope, target: Target): Promise<Pending> {
      const args = targetArgs(target);
      const result = decodePending(await native().prepare(...scopeArgs(scope), ...args));
      if (result.categoryId !== args[0] || result.expectedVersion !== args[1] ||
          result.decision !== args[2]) {
        throw new Error('Category review journal target mismatch');
      }
      return result;
    },
    async observe(scope: Scope, pending: Pending): Promise<void> {
      const record = decodePending(pending);
      if (await native().observe(...scopeArgs(scope), ...targetArgs(record),
        record.requestId) !== true) {
        throw new Error('Category review observation unconfirmed');
      }
    },
  };
}
