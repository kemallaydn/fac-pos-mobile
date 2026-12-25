/**
 * POS-INT-003/004, POS-MOB-004B. Admitted FAC POS backend HTTP routes.
 * Contract: fac-pos-backend/src/main/resources/contracts/openapi/fac-pos-v1.yaml
 * No sale/payment/provider endpoint is available; never fabricate one.
 */
export type SystemPing = Readonly<{status: 'UP'}>;
export type PosPasswordSession = Readonly<{
  accessToken: string;
  accessTokenExpiresAt: string;
  user: CurrentPosUser;
}>;
export type CurrentPosUser = Readonly<{id: string; displayName: string}>;

/**
 * Read-only server-authorized merchant/store selections.
 * This is NOT terminal activation, permission to charge or payment readiness.
 */
export type PosMerchantRole = 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR';
export type AuthorizedPosStore = Readonly<{id: string; code: string; name: string}>;
export type AuthorizedPosMerchant = Readonly<{
  id: string;
  name: string;
  role: PosMerchantRole;
  stores: readonly AuthorizedPosStore[];
}>;
export type CurrentPosContext = Readonly<{
  userId: string;
  merchants: readonly AuthorizedPosMerchant[];
}>;

/** Identity only: the PMS response contains no verified price or tax. */
export type CatalogIdentityItem = Readonly<{
  barcode: string;
  stockCode: string;
  description: string;
}>;
export type CatalogIdentityResult = Readonly<{
  status: 'FOUND' | 'NOT_FOUND' | 'UNKNOWN';
  item: CatalogIdentityItem | null;
}>;
/** Exact INTERNAL merchant product identity only. No PMS fallback or sale quote. */
export type InternalCatalogIdentityResult =
  | Readonly<{status: 'FOUND'; item: CatalogIdentityItem}>
  | Readonly<{status: 'NOT_FOUND'; item: null}>;

export type CatalogLookupQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  storeId: string;
  terminalId: string;
  barcode: string;
}>;
/** Eligible terminal identifiers only. Not proof of device possession or financial authority. */
export type EligiblePosTerminal = Readonly<{id: string; code: string}>;
export type EligiblePosTerminalsResponse = Readonly<{
  terminals: readonly EligiblePosTerminal[];
}>;
export type EligiblePosTerminalQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  storeId: string;
}>;

/** Persisted but UNPRICED, UNVERIFIED identity metadata. Never sell from this. */
export type IdentityDraftLine = CatalogIdentityItem & Readonly<{quantity: number}>;
export type IdentityDraftSnapshot = Readonly<{
  draftId: string;
  merchantId: string;
  storeId: string;
  terminalId: string;
  version: number;
  status: 'UNPRICED';
  items: readonly IdentityDraftLine[];
  updatedAt: string;
}>;
export type IdentityDraftScope = Readonly<{
  accessToken: string;
  merchantId: string;
  storeId: string;
  terminalId: string;
}>;
export type IdentityDraftSaveRequest = IdentityDraftScope & Readonly<{
  lines: readonly IdentityDraftLine[];
  draftId?: string;
  expectedVersion?: number;
}>;
/** Summary metadata only, never verified sale identity or price. */
export type OwnIdentityDraftSummary = Readonly<{
  draftId: string;
  version: number;
  itemCount: number;
  status: 'UNPRICED';
  updatedAt: string;
}>;
export type OwnIdentityDraftHistory = Readonly<{
  drafts: readonly OwnIdentityDraftSummary[];
}>;


/** Only the active merchant OWNER may read these source-of-truth staff rows. */
/** Non-financial merchant-owned INTERNAL product identity. */
export type InternalProductRegistration = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  sku: string; description: string; barcode: string;
}>;
export type InternalRegisteredProduct = Readonly<{
  id: string; merchantId: string; sku: string; description: string; barcode: string;
}>;

/** Optional, terminal-verified, identity-only INTERNAL text search (not pricing). */
export type InternalCatalogIdentitySearchQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  storeId: string;
  terminalId: string;
  query: string;
  page?: number;
  limit?: number;
}>;

export type InternalProductListQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  page?: number; limit?: number; query?: string;
}>;
export type InternalProductListItem = Readonly<{
  id: string; sku: string; description: string; barcodes: readonly string[];
}>;
export type InternalProductListPage = Readonly<{
  merchantId: string; storeId: string; page: number; limit: number;
  hasNext: boolean; products: readonly InternalProductListItem[];
}>;


/** Merchant taxonomy drafts are PROPOSED_UNVERIFIED, NEVER usable for checkout. */
export type InternalCategoryProposalQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  page?: number; limit?: number;
}>;
export type InternalUnverifiedCategory = Readonly<{
  id: string; merchantId: string; originStoreId: string;
  code: string; displayName: string; status: 'PROPOSED_UNVERIFIED';
}>;
export type InternalCategoryProposalPage = Readonly<{
  merchantId: string; storeId: string; page: number; limit: number;
  hasNext: boolean; categories: readonly InternalUnverifiedCategory[];
}>;

export type InternalCategoryProposalCreate = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  code: string; displayName: string;
}>;

export type InternalProductCategoryProposalCreate = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  productId: string; categoryId: string;
}>;
export type InternalProductCategoryProposalReceipt = Readonly<{
  id: string; merchantId: string; originStoreId: string;
  productId: string; categoryId: string; status: 'PROPOSED_UNVERIFIED';
}>;
export type InternalProductCategoryProposalHistoryQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  productId: string; page?: number; limit?: number;
}>;
export type InternalProductCategoryProposalHistoryPage = Readonly<{
  merchantId: string; storeId: string; productId: string;
  page: number; limit: number; hasNext: boolean;
  assignments: readonly InternalProductCategoryProposalReceipt[];
}>;
export type InternalCategoryProposalProductQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  categoryId: string; page?: number; limit?: number;
}>;
export type InternalCategoryProposalProductIdentity = Readonly<{
  proposalId: string; originStoreId: string; productId: string;
  sku: string; description: string; status: 'PROPOSED_UNVERIFIED';
}>;
export type InternalCategoryProposalProductPage = Readonly<{
  merchantId: string; storeId: string; categoryId: string;
  status: 'PROPOSED_UNVERIFIED'; page: number; limit: number; hasNext: boolean;
  products: readonly InternalCategoryProposalProductIdentity[];
}>;
export type InternalCategoryReviewQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  categoryId: string; page?: number; limit?: number;
}>;
export type InternalCategoryReviewEvidence = Readonly<{
  requestId: string; merchantId: string; storeId: string; categoryId: string;
  version: string; decision: 'READY_FOR_FURTHER_VERIFICATION' | 'NEEDS_REVISION';
  status: 'REVIEW_ONLY_UNVERIFIED'; recordedAt: string;
}>;
export type InternalCategoryReviewReadinessQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; categoryId: string;
}>;
export type InternalCategoryReviewReadiness = Readonly<{
  merchantId: string; storeId: string; categoryId: string; expectedVersion: string;
  status: 'REVIEW_ONLY_UNVERIFIED';
}>;
export type InternalCategoryReviewSubmission = Readonly<{
  accessToken: string; merchantId: string; storeId: string; categoryId: string;
  requestId: string; expectedVersion: string;
  decision: InternalCategoryReviewEvidence['decision'];
}>;
export type InternalCategoryReviewSubmissionReceipt = Readonly<{
  review: InternalCategoryReviewEvidence; replayed: boolean;
}>;
export type InternalCategoryReviewPage = Readonly<{
  merchantId: string; storeId: string; categoryId: string;
  categoryStatus: 'PROPOSED_UNVERIFIED';
  page: number; limit: number; hasNext: boolean;
  reviews: readonly InternalCategoryReviewEvidence[];
}>;


/** Historical count OBSERVATIONS are NOT sellable stock or approved units. */
export type InternalStockObservationQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  page?: number; limit?: number;
  productId?: string; unitProposalId?: string;
}>;
export type InternalUnverifiedStockObservation = Readonly<{
  id: string; merchantId: string; storeId: string;
  productId: string; unitProposalId: string; quantityAtoms: number;
  status: 'PROPOSED_UNVERIFIED';
}>;
export type InternalStockObservationPage = Readonly<{
  merchantId: string; storeId: string; page: number; limit: number;
  hasNext: boolean; observations: readonly InternalUnverifiedStockObservation[];
}>;

/** Historical UNVERIFIED observation difference, never an inventory ledger entry. */
export type InternalStockObservationComparisonQuery = Readonly<{
  accessToken: string;
  merchantId: string; storeId: string; fromId: string; toId: string;
}>;
export type InternalStockObservationComparison = Readonly<{
  merchantId: string; storeId: string; productId: string; unitProposalId: string;
  fromId: string; toId: string; fromCountAtoms: number;
  toCountAtoms: number; deltaCountAtoms: number;
  status: 'COMPARISON_ONLY_UNVERIFIED';
}>;

/** Unverified merchant-wide candidate ratio; never checkout/scale conversion authority. */
export type InternalUnitConversionQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  page?: number; limit?: number;
}>;
export type InternalUnitConversionDetailQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; id: string;
}>;
export type InternalUnverifiedUnitConversionCandidate = Readonly<{
  id: string; merchantId: string; originStoreId: string;
  lowerUnitId: string; upperUnitId: string;
  numerator: string; denominator: string; status: 'PROPOSED_UNVERIFIED';
}>;
export type InternalUnitConversionPage = Readonly<{
  merchantId: string; storeId: string; page: number; limit: number;
  hasNext: boolean; candidates: readonly InternalUnverifiedUnitConversionCandidate[];
}>;

/** Unverified unit definitions are never approved conversion or scale authority. */
export type InternalUnitProposalQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  page?: number; limit?: number;
}>;
export type InternalUnverifiedUnitProposal = Readonly<{
  id: string; merchantId: string; originStoreId: string;
  unitCode: string; dimension: 'COUNT' | 'MASS' | 'VOLUME';
  proposedFractionalDigits: number; status: 'PROPOSED_UNVERIFIED';
}>;
export type InternalUnitProposalPage = Readonly<{
  merchantId: string; storeId: string; page: number; limit: number;
  hasNext: boolean; units: readonly InternalUnverifiedUnitProposal[];
}>;

export type InternalStockObservationCreate = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  productId: string; unitProposalId: string; quantityAtoms: number;
}>;

export type InternalUnitProposalCreate = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
  unitCode: string; dimension: 'COUNT' | 'MASS' | 'VOLUME';
  proposedFractionalDigits: number;
}>;

/** Server-verified, versioned administrative INTERNAL identity, never price/stock. */
export type InternalProductAdminQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; productId: string;
}>;
export type InternalProductRename = InternalProductAdminQuery & Readonly<{
  expectedVersion: number; description: string;
}>;
export type InternalProductDisable = InternalProductAdminQuery & Readonly<{
  expectedVersion: number;
}>;
/** Explicit extra barcode identity, never a price, inventory or sale action. */
export type InternalProductBarcodeAlias = InternalProductAdminQuery & Readonly<{
  expectedVersion: number; barcode: string;
}>;
export type InternalProductAdminDetail = Readonly<{
  id: string; merchantId: string; sku: string; description: string;
  active: boolean; version: number;
}>;

/** Unapproved store price DRAFTs only; NEVER a checkout or published price. */
export type InternalPriceDraftScope = Readonly<{
  accessToken: string; merchantId: string; storeId: string;
}>;
export type InternalPriceDraftCreate = InternalPriceDraftScope & Readonly<{
  productId: string; currencyCode: string; minorDigits: number;
  unitPriceMinor: string;
}>;
export type InternalPriceDraftLookup = InternalPriceDraftScope & Readonly<{
  productId: string; currencyCode: string;
}>;
export type InternalPriceDraftById = InternalPriceDraftScope & Readonly<{
  draftId: string;
}>;
export type InternalPriceDraftRevise = InternalPriceDraftById & Readonly<{
  expectedVersion: string; unitPriceMinor: string;
}>;
export type InternalPriceDraftView = Readonly<{
  id: string; merchantId: string; storeId: string; productId: string;
  currencyCode: string; minorDigits: number; unitPriceMinor: string;
  version: string; state: 'DRAFT';
}>;

export type OperatorRosterEntry = Readonly<{
  userId: string;
  displayName: string;
  role: PosMerchantRole;
  posUserActive: boolean;
  allActiveStores: boolean;
  assignedStoreIds: readonly string[];
}>;
export type OperatorRosterResponse = Readonly<{
  merchantId: string;
  operators: readonly OperatorRosterEntry[];
  nextAfterUserId: string | null;
}>;
export type OperatorRosterQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  limit?: number;
  afterUserId?: string;
}>;

/** OWNER-only nonfinancial server audit projection; all raw approval fields denied. */
export type OwnerAuditAction =
  | 'MEMBERSHIP_GRANTED' | 'MEMBERSHIP_ROLE_CHANGED' | 'MEMBERSHIP_DEACTIVATED'
  | 'OPERATOR_PROVISIONED' | 'STORE_ASSIGNED'
  | 'TERMINAL_REGISTERED' | 'TERMINAL_SUSPENDED' | 'TERMINAL_REVOKED'
  | 'TERMINAL_ACTIVATED' | 'DEVICE_KEY_ADMITTED' | 'DEVICE_KEY_REVOKED';
export type OwnerAuditEntry = Readonly<{
  eventId: string;
  action: OwnerAuditAction;
  occurredAt: string;
  actorUserId: string | null;
  subjectId: string;
  storeId: string | null;
  terminalId: string | null;
}>;
export type OwnerAuditHistoryResponse = Readonly<{
  merchantId: string;
  events: readonly OwnerAuditEntry[];
  nextBeforeAt: string | null;
  nextBeforeId: string | null;
}>;
export type OwnerAuditHistoryQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  limit?: number;
  beforeAt?: string;
  beforeId?: string;
}>;

export type ReconciliationReason =
  | 'PAYMENT_UNCERTAIN' | 'TMS_UNCERTAIN' | 'TMS_REJECTED'
  | 'LOCAL_ACK_LOST' | 'DEVICE_RECOVERY' | 'RECEIPT_UNCERTAIN'
  | 'RECEIPT_REJECTED' | 'SYNC_UNCERTAIN' | 'SYNC_REJECTED';

export type ReconciliationReviewEntry = Readonly<{
  caseId: string; reason: ReconciliationReason; status: 'OPEN'; openedAt: string;
}>;
export type ReconciliationReviewPage = Readonly<{
  merchantId: string; storeId: string; page: number; hasNext: boolean;
  entries: readonly ReconciliationReviewEntry[];
}>;
export type ReconciliationReviewQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; page?: number; limit?: number;
}>;

const RECONCILIATION_REASONS = new Set<string>([
  'PAYMENT_UNCERTAIN', 'TMS_UNCERTAIN', 'TMS_REJECTED', 'LOCAL_ACK_LOST',
  'DEVICE_RECOVERY', 'RECEIPT_UNCERTAIN', 'RECEIPT_REJECTED',
  'SYNC_UNCERTAIN', 'SYNC_REJECTED',
]);

export type DaySalesCurrencyTotals = Readonly<{
  currency: string; minorDigits: number;
  completedCount: number; pendingCount: number; reconciliationCount: number;
  completedNetMinor: string; completedTaxMinor: string; completedGrossMinor: string;
  completedCashMinor: string; completedCardMinor: string; pendingConfirmedMinor: string;
  reconciliationConfirmedMinor: string; unresolvedRequestedMinor: string;
}>;
export type DaySalesReport = Readonly<{
  merchantId: string; storeId: string; day: string; zone: 'Europe/Istanbul';
  start: string; endExclusive: string; asOf: string; basis: 'QUOTE_BOUND_RESERVATION_DAY';
  unboundReservationCount: string; currencies: readonly DaySalesCurrencyTotals[];
}>;
export type DayRefundCurrencyTotals = Readonly<{
  currency: string; minorDigits: number;
  confirmedRefundMinor: string; refundedCashMinor: string; refundedCardMinor: string;
  retainedCompletedMinor: string; unresolvedRefundRequestedMinor: string;
  refundReviewSaleCount: number; excludedConfirmedRefundMinor: string;
  excludedUnresolvedRefundMinor: string; excludedReviewSaleCount: number;
}>;
export type DaySalesRefundReport = Readonly<{
  sales: DaySalesReport; refunds: readonly DayRefundCurrencyTotals[];
}>;
export type DayCashCurrencyTotals = Readonly<{
  currency:string; minorDigits:number; bucket:'COMPLETED'|'PENDING'|'RECONCILIATION';
  recordedCount:number; missingCount:number; recordedAppliedMinor:string; missingAppliedMinor:string;
  recordedReceivedMinor:string; recordedChangeMinor:string; detailComplete:boolean;
}>;
export type DaySalesCashReport = DaySalesRefundReport & Readonly<{
  cashFunding:readonly DayCashCurrencyTotals[];
}>;
export type DaySalesReportQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; day: string;
}>;

export type FinancialReviewEntry = Readonly<{
  requestId: string; kind: 'LOCAL_CANCEL' | 'ITEM_REFUND';
  requestedAt: string; expiresAt: string; currency: string; minorDigits: number;
  requestedAmountMinor: string; lineCount: number; quantity: number;
}>;
export type FinancialReviewPage = Readonly<{
  merchantId: string; storeId: string; page: number; hasNext: boolean;
  entries: readonly FinancialReviewEntry[];
}>;
export type FinancialReviewQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; page?: number; limit?: number;
}>;

export type FinancialDetailQuery = Readonly<{
  accessToken: string; merchantId: string; storeId: string; requestId: string;
}>;
export type FinancialReviewLine = Readonly<{
  lineIndex: number; barcode: string; stockCode: string; soldQuantity: number; requestedQuantity: number;
}>;
export type FinancialReviewDetail = Readonly<{
  merchantId: string; storeId: string; preview: FinancialReviewEntry; lines: readonly FinancialReviewLine[];
}>;
export type SaleRecoveryQuery=Readonly<{
  accessToken:string;merchantId:string;storeId:string;terminalId:string;clientTransactionId:string;
}>;
export type SaleRecoveryStatus=Readonly<Omit<SaleRecoveryQuery,'accessToken'> & {
  quoteBound:boolean;tenderJournalPresent:boolean;lifecycleJournalPresent:boolean;
  localCancellationRecorded:boolean;openReconciliation:boolean;
}>;
export type SaleRecoveryReconciliation=Readonly<Omit<SaleRecoveryQuery,'accessToken'> & ReconciliationReviewEntry>;
export type SaleRecoveryEvidenceEntry=Readonly<{
  evidenceId:string;providerKind:'ACQUIRER'|'TMS';
  observation:'CAPTURED'|'DECLINED'|'RECORDED'|'REJECTED'|'PENDING';
  observedAt:string;recordedAt:string;disposition:'HOLD';
}>;
export type SaleRecoveryEvidenceQuery=SaleRecoveryQuery & Readonly<{caseId:string;page:number;limit:number}>;
export type SaleRecoveryEvidencePage=Readonly<Omit<SaleRecoveryEvidenceQuery,'accessToken'|'limit'> & {
  hasNext:boolean;entries:readonly SaleRecoveryEvidenceEntry[];
}>;
export type SaleRecoveryReviewScope=SaleRecoveryQuery & Readonly<{caseId:string}>;
export type SaleRecoveryReviewQuery=SaleRecoveryReviewScope & Readonly<{page:number;limit:number}>;
export type SaleRecoveryReviewEntry=Readonly<{
  requestId:string;evidenceId:string;ownRequest:boolean;requestedAt:string;expiresAt:string;
  state:'PENDING'|'EXPIRED'|'HOLD_APPROVED'|'REJECTED';decidedAt:string|null;
}>;
export type SaleRecoveryReviewPage=Readonly<Omit<SaleRecoveryReviewQuery,'accessToken'|'limit'> & {
  hasNext:boolean;entries:readonly SaleRecoveryReviewEntry[];
}>;
export type SaleRecoveryReviewSubmission=SaleRecoveryReviewScope & Readonly<{requestId:string;evidenceId:string}>;
export type SaleRecoveryReviewReceipt=Readonly<Omit<SaleRecoveryReviewSubmission,'accessToken'> & {
  expiresAt:string;duplicate:boolean;
}>;
export type SaleRecoveryReviewStatus=Readonly<Omit<SaleRecoveryReviewScope,'accessToken'> & {
  entry:SaleRecoveryReviewEntry;
}>;
export type FinancialDecisionState = 'PENDING' | 'EXPIRED' | 'APPROVED' | 'REJECTED';
export type FinancialHistoryEntry = Readonly<{
  requestId:string; kind:FinancialReviewEntry['kind']; requestedAt:string; state:FinancialDecisionState;
}>;
export type FinancialHistoryPage = Readonly<{
  merchantId:string; storeId:string; page:number; hasNext:boolean; entries:readonly FinancialHistoryEntry[];
}>;
export type FinancialDecisionStatus = Readonly<{
  merchantId: string; storeId: string; requestId: string; state: FinancialDecisionState;
}>;
export type FinancialRejection = Readonly<{requestId:string;duplicate:boolean}>;

export type PosApiFailureKind =
  | 'CONFIGURATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'HTTP_ERROR'
  | 'NETWORK_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE';

// Diagnostic HTTP request IDs are server-generated UUIDv4, NOT sale IDs,
// payment idempotency keys, merchant IDs, receipts, or client-supplied headers.
const DIAGNOSTIC_UUID4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class PosApiFailure extends Error {
  readonly name = 'PosApiFailure';
  readonly kind: PosApiFailureKind;
  readonly status?: number;
  readonly diagnosticRequestId?: string;
  constructor(kind: PosApiFailureKind, status?: number, diagnosticRequestId?: string) {
    super(kind);
    this.kind = kind;
    this.status = status;
    // Even a mocked or malicious caller cannot inject arbitrary text into UI.
    if (typeof diagnosticRequestId === 'string' &&
        diagnosticRequestId.length === 36 &&
        DIAGNOSTIC_UUID4.test(diagnosticRequestId)) {
      this.diagnosticRequestId = diagnosticRequestId.toLowerCase();
    }
  }
}

export type HttpResponse = Readonly<{
  ok: boolean;
  status: number;
  /** React Native fetch supports Headers.get; injected test ports may omit it. */
  headers?: Readonly<{get(name: string): string | null}>;
  json(): Promise<unknown>;
}>;

/** Never copy URL, body, tokens, receipt or raw attacker-controlled headers. */
function serverDiagnosticId(response: HttpResponse): string | undefined {
  try {
    const value = response.headers?.get('X-Request-Id');
    return typeof value === 'string' && value.length === 36 &&
      DIAGNOSTIC_UUID4.test(value) ? value.toLowerCase() : undefined;
  } catch {
    // Reading an optional native header must never change an HTTP outcome.
    return undefined;
  }
}
export type HttpTransport = (
  url: string,
  init: {
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    headers: Record<string, string>;
    redirect: 'error';
    signal: AbortSignal;
    body?: string;
  },
) => Promise<HttpResponse>;

export type PosApiOptions = Readonly<{
  baseUrl: string;
  transport?: HttpTransport;
  timeoutMs?: number;
  /** HTTP is permitted only for explicit loopback development. Never for a LAN/POS server. */
  allowHttpLoopback?: boolean;
}>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const POS_ROLES = new Set(['OWNER', 'MANAGER', 'CASHIER', 'AUDITOR']);
const AUDIT_ACTIONS = new Set<OwnerAuditAction>([
  'MEMBERSHIP_GRANTED', 'MEMBERSHIP_ROLE_CHANGED', 'MEMBERSHIP_DEACTIVATED',
  'OPERATOR_PROVISIONED', 'STORE_ASSIGNED',
  'TERMINAL_REGISTERED', 'TERMINAL_SUSPENDED', 'TERMINAL_REVOKED',
  'TERMINAL_ACTIVATED', 'DEVICE_KEY_ADMITTED', 'DEVICE_KEY_REVOKED',
]);
const AUDIT_INSTANT_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;
export function validIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 20 || value.length > 40) return false;
  const match = AUDIT_INSTANT_PATTERN.exec(value);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  // Date.parse silently normalizes dates such as Feb 30 and midnight 24:00.
  // Those cannot be sent as an exact audit cursor or accepted as evidence.
  const yearMonthDay = value.slice(0, 10);
  const date = Date.parse(yearMonthDay + 'T00:00:00Z');
  return Number.isFinite(date) &&
    new Date(date).toISOString().slice(0, 10) === yearMonthDay &&
    Number(match[1].slice(11, 13)) < 24;
}
/** Compare UTC seconds and fractional nanoseconds without Date.parse's ms truncation. */
function auditInstantParts(value: string): readonly [number, number] {
  const parts = AUDIT_INSTANT_PATTERN.exec(value);
  if (!parts) throw new PosApiFailure('INVALID_RESPONSE');
  return [Date.parse(parts[1] + parts[3]) / 1000,
    Number((parts[2] ?? '').padEnd(9, '0'))];
}
function auditKeyOlder(nextAt: string, nextId: string,
    previousAt: string, previousId: string): boolean {
  const [nextSecond, nextNanos] = auditInstantParts(nextAt);
  const [oldSecond, oldNanos] = auditInstantParts(previousAt);
  return nextSecond < oldSecond || (nextSecond === oldSecond &&
    (nextNanos < oldNanos || (nextNanos === oldNanos &&
      nextId.toLowerCase() < previousId.toLowerCase())));
}
const REVIEW_SCOPE_IDS=['merchantId','storeId','terminalId','clientTransactionId','caseId'] as const;
function reviewScopeQuery(input:SaleRecoveryReviewScope):string {
  if(!input||REVIEW_SCOPE_IDS.some(k=>typeof input[k]!=='string'||!UUID.test(input[k])))
    throw new PosApiFailure('CONFIGURATION');
  return '?'+REVIEW_SCOPE_IDS.map(k=>k+'='+encodeURIComponent(input[k])).join('&');
}
function decodeReviewScope(value:Record<string,unknown>,input:SaleRecoveryReviewScope) {
  for(const k of REVIEW_SCOPE_IDS){
    const id=value[k];
    if(typeof id!=='string'||!UUID.test(id)||id.toLowerCase()!==input[k].toLowerCase())
      throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {merchantId:input.merchantId,storeId:input.storeId,terminalId:input.terminalId,
    clientTransactionId:input.clientTransactionId,caseId:input.caseId};
}
function decodeReviewEntry(entry:unknown):SaleRecoveryReviewEntry {
  if(!strictObject(entry,['requestId','evidenceId','ownRequest','requestedAt','expiresAt','state','decidedAt'])||
      typeof entry.requestId!=='string'||!UUID.test(entry.requestId)||
      typeof entry.evidenceId!=='string'||!UUID.test(entry.evidenceId)||typeof entry.ownRequest!=='boolean'||
      !validIsoDate(entry.requestedAt)||!validIsoDate(entry.expiresAt)||
      (entry.state!=='PENDING'&&entry.state!=='EXPIRED'&&entry.state!=='HOLD_APPROVED'&&entry.state!=='REJECTED'))
    throw new PosApiFailure('INVALID_RESPONSE');
  const [start,nanos]=auditInstantParts(entry.requestedAt),[end,endNanos]=auditInstantParts(entry.expiresAt);
  if(end-start!==300||endNanos!==nanos)throw new PosApiFailure('INVALID_RESPONSE');
  if(entry.state==='PENDING'||entry.state==='EXPIRED'){
    if(entry.decidedAt!==null)throw new PosApiFailure('INVALID_RESPONSE');
  }else{
    if(!validIsoDate(entry.decidedAt))throw new PosApiFailure('INVALID_RESPONSE');
    const [decision,decisionNanos]=auditInstantParts(entry.decidedAt);
    if(decision<start||(decision===start&&decisionNanos<nanos)||
        decision>end||(decision===end&&decisionNanos>=endNanos))throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {requestId:entry.requestId,evidenceId:entry.evidenceId,ownRequest:entry.ownRequest,
    requestedAt:entry.requestedAt,expiresAt:entry.expiresAt,state:entry.state,decidedAt:entry.decidedAt as string|null};
}
const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

function verifiedAccessToken(value: string): string {
  if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value)) {
    throw new PosApiFailure('CONFIGURATION');
  }
  return value;
}

function validText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= maxLength;
}

/** Fail closed on malformed or unexpected server scope fields. */
function decodePosContext(value: unknown): CurrentPosContext {
  if (!strictObject(value, ['userId', 'merchants']) ||
      typeof value.userId !== 'string' || !UUID.test(value.userId) ||
      !Array.isArray(value.merchants)) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }

  const seenMerchants = new Set<string>();
  const merchants: AuthorizedPosMerchant[] = value.merchants.map((entry: unknown) => {
    if (!strictObject(entry, ['id', 'name', 'role', 'stores']) ||
        typeof entry.id !== 'string' || !UUID.test(entry.id) ||
        !validText(entry.name, 200) ||
        typeof entry.role !== 'string' || !POS_ROLES.has(entry.role) ||
        !Array.isArray(entry.stores) || seenMerchants.has(entry.id.toLowerCase())) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    seenMerchants.add(entry.id.toLowerCase());
    const seenStores = new Set<string>();
    const stores: AuthorizedPosStore[] = entry.stores.map((store: unknown) => {
      if (!strictObject(store, ['id', 'code', 'name']) ||
          typeof store.id !== 'string' || !UUID.test(store.id) ||
          !validText(store.code, 40) || !validText(store.name, 200) ||
          seenStores.has(store.id.toLowerCase())) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      seenStores.add(store.id.toLowerCase());
      return {id: store.id, code: store.code, name: store.name};
    });
    return {id: entry.id, name: entry.name, role: entry.role as PosMerchantRole, stores};
  });
  return {userId: value.userId, merchants};
}

/** Fail closed on extra/foreign/money/PII fields in administrative roster JSON. */
function decodeOperatorRoster(value: unknown, expectedMerchant: string,
    limit: number, afterUserId?: string): OperatorRosterResponse {
  if (!strictObject(value, ['merchantId', 'operators', 'nextAfterUserId']) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== expectedMerchant.toLowerCase() ||
      !Array.isArray(value.operators) || value.operators.length > limit ||
      (value.nextAfterUserId !== null &&
        (typeof value.nextAfterUserId !== 'string' || !UUID.test(value.nextAfterUserId)))) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const seen = new Set<string>();
  const operators: OperatorRosterEntry[] = value.operators.map((entry: unknown) => {
    if (!strictObject(entry, ['userId', 'displayName', 'role',
        'posUserActive', 'allActiveStores', 'assignedStoreIds']) ||
        typeof entry.userId !== 'string' || !UUID.test(entry.userId) ||
        seen.has(entry.userId.toLowerCase()) ||
        !validText(entry.displayName, 160) ||
        typeof entry.role !== 'string' || !POS_ROLES.has(entry.role) ||
        typeof entry.posUserActive !== 'boolean' ||
        typeof entry.allActiveStores !== 'boolean' ||
        !Array.isArray(entry.assignedStoreIds) || entry.assignedStoreIds.length > 1000) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    const stores = new Set<string>();
    const assignedStoreIds: string[] = entry.assignedStoreIds.map((id: unknown) => {
      if (typeof id !== 'string' || !UUID.test(id) ||
          stores.has(id.toLowerCase())) throw new PosApiFailure('INVALID_RESPONSE');
      stores.add(id.toLowerCase());
      return id;
    });
    if ((entry.allActiveStores && assignedStoreIds.length > 0) ||
        (entry.allActiveStores !== (entry.role === 'OWNER' || entry.role === 'MANAGER'))) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    seen.add(entry.userId.toLowerCase());
    return {userId: entry.userId, displayName: entry.displayName,
      role: entry.role as PosMerchantRole,
      posUserActive: entry.posUserActive, allActiveStores: entry.allActiveStores,
      assignedStoreIds};
  });
  // UUID keyset is ascending/exclusive; a regressing page is invalid.
  let previous = afterUserId?.toLowerCase();
  for (const operator of operators) {
    const current = operator.userId.toLowerCase();
    if (previous !== undefined && current <= previous) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    previous = current;
  }
  const cursor = value.nextAfterUserId as string | null;
  if (cursor !== null && (operators.length !== limit ||
      operators[operators.length - 1]?.userId.toLowerCase() !== cursor.toLowerCase())) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {merchantId: value.merchantId, operators, nextAfterUserId: cursor};
}

/** Exact-key auditing: unknown provider, money and approval data cannot enter the UI. */
function decodeOwnerAuditHistory(value: unknown, merchantId: string,
    limit: number, beforeAt?: string, beforeId?: string): OwnerAuditHistoryResponse {
  if (!strictObject(value, ['merchantId', 'events', 'nextBeforeAt', 'nextBeforeId']) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
      !Array.isArray(value.events) || value.events.length > limit ||
      (value.nextBeforeAt !== null && !validIsoDate(value.nextBeforeAt)) ||
      (value.nextBeforeId !== null &&
        (typeof value.nextBeforeId !== 'string' || !UUID.test(value.nextBeforeId))) ||
      ((value.nextBeforeAt === null) !== (value.nextBeforeId === null))) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const seen = new Set<string>();
  let previousAt = beforeAt;
  let previousId = beforeId;
  const events: OwnerAuditEntry[] = value.events.map((event: unknown) => {
    if (!strictObject(event, ['eventId', 'action', 'occurredAt',
        'actorUserId', 'subjectId', 'storeId', 'terminalId']) ||
        typeof event.eventId !== 'string' || !UUID.test(event.eventId) ||
        seen.has(event.eventId.toLowerCase()) ||
        typeof event.action !== 'string' ||
        !AUDIT_ACTIONS.has(event.action as OwnerAuditAction) ||
        !validIsoDate(event.occurredAt) ||
        typeof event.subjectId !== 'string' || !UUID.test(event.subjectId) ||
        (event.actorUserId !== null &&
          (typeof event.actorUserId !== 'string' || !UUID.test(event.actorUserId))) ||
        (event.storeId !== null &&
          (typeof event.storeId !== 'string' || !UUID.test(event.storeId))) ||
        (event.terminalId !== null &&
          (typeof event.terminalId !== 'string' || !UUID.test(event.terminalId)))) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    // The cursor is strictly exclusive on (occurredAt DESC, eventId DESC).
    // Reject out-of-order server rows, including sub-millisecond timestamps
    // that Date.parse alone would incorrectly treat as equal.
    if (previousAt !== undefined && previousId !== undefined &&
        !auditKeyOlder(event.occurredAt, event.eventId, previousAt, previousId)) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    previousAt = event.occurredAt;
    previousId = event.eventId;
    seen.add(event.eventId.toLowerCase());
    return {
      eventId: event.eventId,
      action: event.action as OwnerAuditAction,
      occurredAt: event.occurredAt,
      actorUserId: event.actorUserId,
      subjectId: event.subjectId,
      storeId: event.storeId,
      terminalId: event.terminalId,
    };
  });
  const cursorAt = value.nextBeforeAt as string | null;
  const cursorId = value.nextBeforeId as string | null;
  const last = events[events.length - 1];
  if (cursorAt !== null && (events.length !== limit || !last ||
      last.occurredAt !== cursorAt ||
      last.eventId.toLowerCase() !== cursorId?.toLowerCase())) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {merchantId: value.merchantId, events,
    nextBeforeAt: cursorAt, nextBeforeId: cursorId};
}

/** Never turn UNKNOWN or NOT_FOUND into a zero-priced cart item. */
function decodeCatalogIdentity(value: unknown): CatalogIdentityResult {
  if (!strictObject(value, ['status', 'item']) ||
      (value.status !== 'FOUND' && value.status !== 'NOT_FOUND' && value.status !== 'UNKNOWN')) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  if (value.status !== 'FOUND') {
    if (value.item !== null) throw new PosApiFailure('INVALID_RESPONSE');
    return {status: value.status, item: null};
  }
  if (!strictObject(value.item, ['barcode', 'stockCode', 'description']) ||
      typeof value.item.barcode !== 'string' || !BARCODE.test(value.item.barcode) ||
      !validText(value.item.stockCode, 100) ||
      !validText(value.item.description, 300)) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {
    status: 'FOUND',
    item: {
      barcode: value.item.barcode,
      stockCode: value.item.stockCode,
      description: value.item.description,
    },
  };
}


/** Validate raw text before trimming can hide controls in an optional filter. */
export function isValidCatalogSearchText(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64 ||
      /[\u0000-\u001f\u007f-\u009f]/.test(value)) {
    return false;
  }
  try {
    encodeURIComponent(value);
    return true;
  } catch {
    return false;
  }
}

/** Internal catalog labels must be literal, bounded, nonblank and valid Unicode. */
export function isValidInternalCatalogLabel(value: unknown, maxLength: number): value is string {
  if (!validText(value, maxLength) || value !== value.trim() ||
      /[\u0000-\u001f\u007f-\u009f]/.test(value)) {
    return false;
  }
  // encodeURIComponent rejects isolated UTF-16 surrogates without changing valid text.
  try {
    encodeURIComponent(value);
    return true;
  } catch {
    return false;
  }
}

/** Terminal search requires a nonblank keyword. Manager listing can omit it. */
export function isValidInternalCatalogSearchQuery(value: unknown): value is string {
  return isValidCatalogSearchText(value) && value.length >= 2 && value === value.trim();
}

/** Shared strict identity-only page decoder for manager and terminal search. */
function decodeInternalIdentityProductPage(
  value: unknown, input: Readonly<{merchantId: string; storeId: string}>,
  page: number, limit: number,
): InternalProductListPage {
  if (!strictObject(value, ['merchantId', 'storeId', 'page', 'limit', 'hasNext', 'products']) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
      typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
      value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
      value.page !== page || value.limit !== limit || typeof value.hasNext !== 'boolean' ||
      !Array.isArray(value.products) || value.products.length > limit ||
      (value.hasNext && (value.products.length !== limit || page === 1000))) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const ids = new Set<string>();
  const codes = new Set<string>();
  const skus = new Set<string>();
  const products: InternalProductListItem[] = value.products.map((entry: unknown) => {
    if (!strictObject(entry, ['id', 'sku', 'description', 'barcodes']) ||
        typeof entry.id !== 'string' || !UUID.test(entry.id) ||
        ids.has(entry.id.toLowerCase()) ||
        typeof entry.sku !== 'string' || !BARCODE.test(entry.sku) || skus.has(entry.sku) ||
        !isValidInternalCatalogLabel(entry.description, 200) ||
        !Array.isArray(entry.barcodes) ||
        entry.barcodes.length < 1 || entry.barcodes.length > 200) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    ids.add(entry.id.toLowerCase());
    skus.add(entry.sku);
    const barcodes: string[] = entry.barcodes.map((barcode: unknown) => {
      if (typeof barcode !== 'string' || !BARCODE.test(barcode) ||
          codes.has(barcode)) throw new PosApiFailure('INVALID_RESPONSE');
      codes.add(barcode);
      return barcode;
    });
    return {id: entry.id, sku: entry.sku,
      description: entry.description, barcodes};
  });
  return {merchantId: input.merchantId, storeId: input.storeId,
    page, limit, hasNext: value.hasNext, products};
}

/** Refuse forged/ambiguous terminal choices or unexpected credentials. */
function decodeEligibleTerminals(value: unknown): EligiblePosTerminalsResponse {
  if (!strictObject(value, ['terminals']) ||
      !Array.isArray(value.terminals) || value.terminals.length > 100) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const ids = new Set<string>();
  const codes = new Set<string>();
  const terminals: EligiblePosTerminal[] = value.terminals.map((terminal: unknown) => {
    if (!strictObject(terminal, ['id', 'code']) ||
        typeof terminal.id !== 'string' || !UUID.test(terminal.id) ||
        !validText(terminal.code, 40) ||
        ids.has(terminal.id.toLowerCase()) || codes.has(terminal.code)) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    ids.add(terminal.id.toLowerCase());
    codes.add(terminal.code);
    return {id: terminal.id, code: terminal.code};
  });
  return {terminals};
}

/** Identity draft revisions are positive PostgreSQL INTEGERs, not JS safe integers. */
export const MAX_IDENTITY_DRAFT_VERSION = 2_147_483_647;

function validIdentityDraftVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) &&
    value >= 1 && value <= MAX_IDENTITY_DRAFT_VERSION;
}

/** Strict, immutable projection. Never accept a claimed price or financial status. */
function decodeIdentityDraft(value: unknown): IdentityDraftSnapshot {
  if (!strictObject(value, ['draftId', 'merchantId', 'storeId', 'terminalId',
      'version', 'status', 'items', 'updatedAt']) ||
      typeof value.draftId !== 'string' || !UUID.test(value.draftId) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
      typeof value.terminalId !== 'string' || !UUID.test(value.terminalId) ||
      value.status !== 'UNPRICED' ||
      !validIdentityDraftVersion(value.version) ||
      typeof value.updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(value.updatedAt)) ||
      !Array.isArray(value.items) || value.items.length < 1 ||
      value.items.length > 80) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const seen = new Set<string>();
  const items: IdentityDraftLine[] = value.items.map((entry: unknown) => {
    if (!strictObject(entry, ['barcode', 'stockCode', 'description', 'quantity']) ||
        typeof entry.barcode !== 'string' || !BARCODE.test(entry.barcode) ||
        !validText(entry.stockCode, 100) || !validText(entry.description, 300) ||
        !Number.isSafeInteger(entry.quantity) ||
        (entry.quantity as number) < 1 || (entry.quantity as number) > 999 ||
        seen.has(entry.barcode)) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    seen.add(entry.barcode);
    return {
      barcode: entry.barcode, stockCode: entry.stockCode,
      description: entry.description, quantity: entry.quantity as number,
    };
  });
  return {
    draftId: value.draftId,
    merchantId: value.merchantId,
    storeId: value.storeId,
    terminalId: value.terminalId,
    version: value.version as number,
    status: 'UNPRICED',
    items,
    updatedAt: value.updatedAt,
  };
}

/** Unknown fields, duplicate IDs, claims of money or malformed dates fail closed. */
function decodeOwnIdentityDraftHistory(
    value: unknown, limit: number, before?: {updatedAt: string; draftId: string},
): OwnIdentityDraftHistory {
  if (!strictObject(value, ['drafts']) ||
      !Array.isArray(value.drafts) || value.drafts.length > limit) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const ids = new Set<string>();
  let previous = before;
  return {drafts: value.drafts.map((row: unknown) => {
    if (!strictObject(row, ['draftId', 'version', 'itemCount', 'status', 'updatedAt']) ||
        typeof row.draftId !== 'string' || !UUID.test(row.draftId) ||
        !validIdentityDraftVersion(row.version) ||
        !Number.isSafeInteger(row.itemCount) || (row.itemCount as number) < 1 ||
        (row.itemCount as number) > 80 || row.status !== 'UNPRICED' ||
        !validIsoDate(row.updatedAt) ||
        ids.has(row.draftId.toLowerCase()) ||
        (previous && !auditKeyOlder(row.updatedAt, row.draftId,
          previous.updatedAt, previous.draftId))) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    ids.add(row.draftId.toLowerCase());
    previous = {updatedAt: row.updatedAt, draftId: row.draftId};
    return {
      draftId: row.draftId, version: row.version as number,
      itemCount: row.itemCount as number, status: 'UNPRICED' as const,
      updatedAt: row.updatedAt,
    };
  })};
}

function checkedDraftScope(input: IdentityDraftScope): string {
  if (!input || !UUID.test(input.merchantId) ||
      !UUID.test(input.storeId) || !UUID.test(input.terminalId)) {
    throw new PosApiFailure('CONFIGURATION');
  }
  return verifiedAccessToken(input.accessToken);
}

function requireSameDraftScope(draft: IdentityDraftSnapshot, input: IdentityDraftScope,
    draftId?: string): IdentityDraftSnapshot {
  if (draft.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
      draft.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
      draft.terminalId.toLowerCase() !== input.terminalId.toLowerCase() ||
      (draftId && draft.draftId.toLowerCase() !== draftId.toLowerCase())) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return draft;
}

function checkedDraftLines(lines: readonly IdentityDraftLine[]): IdentityDraftLine[] {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 80) {
    throw new PosApiFailure('CONFIGURATION');
  }
  const seen = new Set<string>();
  return lines.map(line => {
    if (!strictObject(line, ['barcode', 'stockCode', 'description', 'quantity']) ||
        typeof line.barcode !== 'string' || !BARCODE.test(line.barcode) ||
        !validText(line.stockCode, 100) || !validText(line.description, 300) ||
        !Number.isSafeInteger(line.quantity) || (line.quantity as number) < 1 ||
        (line.quantity as number) > 999 || seen.has(line.barcode)) {
      throw new PosApiFailure('CONFIGURATION');
    }
    seen.add(line.barcode);
    return {
      barcode: line.barcode, stockCode: line.stockCode,
      description: line.description, quantity: line.quantity as number,
    };
  });
}

export function canonicalPosApiOrigin(input:string):string {
  return validatedBaseUrl(input,false);
}

function validatedBaseUrl(input: string, allowHttpLoopback: boolean): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new PosApiFailure('CONFIGURATION');
  }
  const secure = url.protocol === 'https:';
  const local = url.protocol === 'http:' && allowHttpLoopback && LOOPBACK.has(url.hostname);
  if ((!secure && !local) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new PosApiFailure('CONFIGURATION');
  }
  return url.origin;
}

function strictObject(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(value, k));
}

/** V45/V46 proposed ratio parts are exact canonical decimal strings 1..1e12. */
const UNVERIFIED_RATIO_PART = /^(?:[1-9][0-9]{0,11}|1000000000000)$/;
function decodeUnverifiedUnitConversion(value: unknown,
    requestedMerchant: string): InternalUnverifiedUnitConversionCandidate {
  if (!strictObject(value, ['id', 'merchantId', 'originStoreId', 'lowerUnitId',
      'upperUnitId', 'numerator', 'denominator', 'status']) ||
      typeof value.id !== 'string' || !UUID.test(value.id) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== requestedMerchant.toLowerCase() ||
      typeof value.originStoreId !== 'string' || !UUID.test(value.originStoreId) ||
      typeof value.lowerUnitId !== 'string' || !UUID.test(value.lowerUnitId) ||
      typeof value.upperUnitId !== 'string' || !UUID.test(value.upperUnitId) ||
      value.lowerUnitId.toLowerCase() >= value.upperUnitId.toLowerCase() ||
      typeof value.numerator !== 'string' ||
      !UNVERIFIED_RATIO_PART.test(value.numerator) ||
      typeof value.denominator !== 'string' ||
      !UNVERIFIED_RATIO_PART.test(value.denominator) ||
      value.status !== 'PROPOSED_UNVERIFIED') {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  // Every part is at most 1e12, safely below JS MAX_SAFE_INTEGER.
  // Use bounded integer remainder for validation ONLY; never convert the
  // public decimal-string ratio into a floating-point quantity/price.
  let a = Number(value.numerator), b = Number(value.denominator);
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  if (a !== 1) throw new PosApiFailure('INVALID_RESPONSE');
  return {id: value.id, merchantId: requestedMerchant,
    originStoreId: value.originStoreId,
    lowerUnitId: value.lowerUnitId, upperUnitId: value.upperUnitId,
    numerator: value.numerator, denominator: value.denominator,
    status: 'PROPOSED_UNVERIFIED'};
}

function decodeReconciliationReview(value: unknown, input: ReconciliationReviewQuery,
    page: number, limit: number): ReconciliationReviewPage {
  if (!strictObject(value, ['merchantId', 'storeId', 'page', 'hasNext', 'entries']) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
      typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
      value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
      value.page !== page || typeof value.hasNext !== 'boolean' ||
      !Array.isArray(value.entries) || value.entries.length > limit ||
      (value.hasNext && (page === 1000 || value.entries.length !== limit))) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const seen = new Set<string>();
  let previous: ReconciliationReviewEntry | undefined;
  const entries: ReconciliationReviewEntry[] = value.entries.map((entry: unknown) => {
    if (!strictObject(entry, ['caseId', 'reason', 'status', 'openedAt']) ||
        typeof entry.caseId !== 'string' || !UUID.test(entry.caseId) ||
        seen.has(entry.caseId.toLowerCase()) || typeof entry.reason !== 'string' ||
        !RECONCILIATION_REASONS.has(entry.reason) || entry.status !== 'OPEN' ||
        !validIsoDate(entry.openedAt) ||
        (previous && !auditKeyOlder(entry.openedAt, entry.caseId, previous.openedAt, previous.caseId))) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    seen.add(entry.caseId.toLowerCase());
    const row: ReconciliationReviewEntry = {
      caseId: entry.caseId, reason: entry.reason as ReconciliationReason,
      status: 'OPEN', openedAt: entry.openedAt,
    };
    previous = row;
    return row;
  });
  return {merchantId: value.merchantId, storeId: value.storeId, page, hasNext: value.hasNext, entries};
}

const DAY_AMOUNT_KEYS = ['completedNetMinor', 'completedTaxMinor', 'completedGrossMinor',
  'completedCashMinor', 'completedCardMinor', 'pendingConfirmedMinor',
  'reconciliationConfirmedMinor', 'unresolvedRequestedMinor'] as const;
function nonnegativeLong(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(value) &&
    (value.length < 19 || value <= '9223372036854775807');
}
function exactDecimalSum(left: string, right: string): string {
  let i=left.length-1, j=right.length-1, carry=0, result='';
  while (i>=0 || j>=0 || carry) {
    const n=(i>=0?Number(left[i--]):0)+(j>=0?Number(right[j--]):0)+carry;
    result=String(n%10)+result;
    carry=Math.floor(n/10);
  }
  return result;
}
function validReportDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const ms=Date.parse(day+'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===day;
}
function decodeDaySalesReport(value: unknown, input: DaySalesReportQuery): DaySalesReport {
  if (!strictObject(value,['merchantId','storeId','day','zone','start','endExclusive','asOf',
      'basis','unboundReservationCount','currencies']) ||
      typeof value.merchantId!=='string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase()!==input.merchantId.toLowerCase() ||
      typeof value.storeId!=='string' || !UUID.test(value.storeId) ||
      value.storeId.toLowerCase()!==input.storeId.toLowerCase() ||
      value.day!==input.day || value.zone!=='Europe/Istanbul' ||
      value.basis!=='QUOTE_BOUND_RESERVATION_DAY' || !validIsoDate(value.start) ||
      !validIsoDate(value.endExclusive) || !validIsoDate(value.asOf) ||
      !nonnegativeLong(value.unboundReservationCount) ||
      !Array.isArray(value.currencies) || value.currencies.length>200) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  // This provisional endpoint supports only recent Istanbul dates (UTC+03).
  const expectedStart=Date.parse(input.day+'T00:00:00+03:00');
  if (Date.parse(value.start)!==expectedStart || Date.parse(value.endExclusive)!==expectedStart+86400000 ||
      Date.parse(value.asOf)<expectedStart) throw new PosApiFailure('INVALID_RESPONSE');
  const seen=new Set<string>();
  let totalCount=0;
  const currencies: DaySalesCurrencyTotals[]=value.currencies.map((row: unknown)=>{
    if (!strictObject(row,['currency','minorDigits','completedCount','pendingCount',
        'reconciliationCount',...DAY_AMOUNT_KEYS]) ||
        typeof row.currency!=='string' || !/^[A-Z]{3}$/.test(row.currency) ||
        !Number.isInteger(row.minorDigits) || (row.minorDigits as number)<0 || (row.minorDigits as number)>3 ||
        ![row.completedCount,row.pendingCount,row.reconciliationCount].every(n=>
          typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=200) ||
        !DAY_AMOUNT_KEYS.every(key=>nonnegativeLong(row[key]))) throw new PosApiFailure('INVALID_RESPONSE');
    const entry=row as unknown as DaySalesCurrencyTotals;
    const key=entry.currency+':'+entry.minorDigits;
    const count=entry.completedCount+entry.pendingCount+entry.reconciliationCount;
    totalCount+=count;
    if (seen.has(key) || count===0 || totalCount>200 ||
        exactDecimalSum(entry.completedNetMinor,entry.completedTaxMinor)!==entry.completedGrossMinor ||
        exactDecimalSum(entry.completedCashMinor,entry.completedCardMinor)!==entry.completedGrossMinor ||
        (entry.completedCount===0 && entry.completedGrossMinor!=='0') ||
        (entry.completedCount>0 && entry.completedGrossMinor==='0') ||
        (entry.pendingCount===0 && entry.pendingConfirmedMinor!=='0') ||
        (entry.reconciliationCount===0 && entry.reconciliationConfirmedMinor!=='0') ||
        (entry.pendingCount+entry.reconciliationCount===0 && entry.unresolvedRequestedMinor!=='0'))
      throw new PosApiFailure('INVALID_RESPONSE');
    seen.add(key);
    return entry;
  });
  return {merchantId:value.merchantId,storeId:value.storeId,day:input.day,zone:'Europe/Istanbul',
    start:value.start,endExclusive:value.endExclusive,asOf:value.asOf,basis:'QUOTE_BOUND_RESERVATION_DAY',
    unboundReservationCount:value.unboundReservationCount,currencies};
}

const REFUND_AMOUNTS=['confirmedRefundMinor','refundedCashMinor','refundedCardMinor',
  'retainedCompletedMinor','unresolvedRefundRequestedMinor','excludedConfirmedRefundMinor',
  'excludedUnresolvedRefundMinor'] as const;
function decimalAtMost(a:string,b:string):boolean {
  return a.length<b.length || (a.length===b.length && a<=b);
}
function decodeDaySalesRefundReport(value:unknown,input:DaySalesReportQuery):DaySalesRefundReport {
  if(!strictObject(value,['sales','refunds']) || !Array.isArray(value.refunds))
    throw new PosApiFailure('INVALID_RESPONSE');
  const sales=decodeDaySalesReport(value.sales,input);
  if(value.refunds.length!==sales.currencies.length)throw new PosApiFailure('INVALID_RESPONSE');
  const seen=new Set<string>();
  const refunds:DayRefundCurrencyTotals[]=value.refunds.map((row:unknown)=>{
    if(!strictObject(row,['currency','minorDigits','refundReviewSaleCount','excludedReviewSaleCount',...REFUND_AMOUNTS]) ||
        typeof row.currency!=='string' || !Number.isInteger(row.minorDigits) ||
        !REFUND_AMOUNTS.every(k=>nonnegativeLong(row[k])) ||
        ![row.refundReviewSaleCount,row.excludedReviewSaleCount].every(n=>
          typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=200))
      throw new PosApiFailure('INVALID_RESPONSE');
    const t=row as unknown as DayRefundCurrencyTotals;
    const key=t.currency+':'+t.minorDigits;
    const original=sales.currencies.find(s=>s.currency===t.currency && s.minorDigits===t.minorDigits);
    if(!original || seen.has(key) ||
        exactDecimalSum(t.refundedCashMinor,t.refundedCardMinor)!==t.confirmedRefundMinor ||
        exactDecimalSum(t.confirmedRefundMinor,t.retainedCompletedMinor)!==original.completedGrossMinor ||
        !decimalAtMost(exactDecimalSum(t.confirmedRefundMinor,t.unresolvedRefundRequestedMinor),original.completedGrossMinor) ||
        !decimalAtMost(t.refundedCashMinor,original.completedCashMinor) ||
        !decimalAtMost(t.refundedCardMinor,original.completedCardMinor) ||
        t.refundReviewSaleCount>original.completedCount ||
        t.excludedReviewSaleCount>original.pendingCount+original.reconciliationCount ||
        !decimalAtMost(exactDecimalSum(t.excludedConfirmedRefundMinor,t.excludedUnresolvedRefundMinor),
          exactDecimalSum(original.pendingConfirmedMinor,original.reconciliationConfirmedMinor)))
      throw new PosApiFailure('INVALID_RESPONSE');
    seen.add(key);
    return t;
  });
  return {sales,refunds};
}

const CASH_REPORT_AMOUNTS=['recordedAppliedMinor','missingAppliedMinor','recordedReceivedMinor','recordedChangeMinor'] as const;
function decodeDaySalesCashReport(value:unknown,input:DaySalesReportQuery):DaySalesCashReport {
  if(!strictObject(value,['sales','refunds','cashFunding']) || !Array.isArray(value.cashFunding) ||
      value.cashFunding.length>600) throw new PosApiFailure('INVALID_RESPONSE');
  const base=decodeDaySalesRefundReport({sales:value.sales,refunds:value.refunds},input);
  const seen=new Set<string>();
  const completed=new Set<string>();
  const cashFunding:DayCashCurrencyTotals[]=[];
  for(const raw of value.cashFunding) {
    if(!strictObject(raw,['currency','minorDigits','bucket','recordedCount','missingCount','detailComplete',...CASH_REPORT_AMOUNTS]) ||
        typeof raw.currency!=='string' || !Number.isInteger(raw.minorDigits) ||
        (raw.bucket!=='COMPLETED' && raw.bucket!=='PENDING' && raw.bucket!=='RECONCILIATION') ||
        typeof raw.detailComplete!=='boolean' ||
        ![raw.recordedCount,raw.missingCount].every(n=>typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=4000) ||
        !CASH_REPORT_AMOUNTS.every(k=>nonnegativeLong(raw[k]))) throw new PosApiFailure('INVALID_RESPONSE');
    const row=raw as unknown as DayCashCurrencyTotals;
    const unit=row.currency+':'+row.minorDigits;
    const key=unit+':'+row.bucket;
    const original=base.sales.currencies.find(s=>s.currency===row.currency && s.minorDigits===row.minorDigits);
    if(!original || seen.has(key))throw new PosApiFailure('INVALID_RESPONSE');
    const count=row.bucket==='COMPLETED'?original.completedCount:
      row.bucket==='PENDING'?original.pendingCount:original.reconciliationCount;
    const limit=row.bucket==='COMPLETED'?original.completedCashMinor:
      row.bucket==='PENDING'?original.pendingConfirmedMinor:original.reconciliationConfirmedMinor;
    const applied=exactDecimalSum(row.recordedAppliedMinor,row.missingAppliedMinor);
    const attempts=row.recordedCount+row.missingCount;
    if(attempts===0 || attempts>count*20 || row.detailComplete!==(row.missingCount===0) ||
        !decimalAtMost(String(row.recordedCount),row.recordedAppliedMinor) ||
        !decimalAtMost(String(row.missingCount),row.missingAppliedMinor) ||
        (row.recordedCount===0 && (row.recordedAppliedMinor!=='0' || row.recordedReceivedMinor!=='0' || row.recordedChangeMinor!=='0')) ||
        (row.missingCount===0 && row.missingAppliedMinor!=='0') ||
        exactDecimalSum(row.recordedAppliedMinor,row.recordedChangeMinor)!==row.recordedReceivedMinor ||
        !decimalAtMost(applied,limit) || (row.bucket==='COMPLETED' && applied!==limit))
      throw new PosApiFailure('INVALID_RESPONSE');
    seen.add(key);
    if(row.bucket==='COMPLETED')completed.add(unit);
    cashFunding.push(Object.freeze({currency:row.currency,minorDigits:row.minorDigits,bucket:row.bucket,
      recordedCount:row.recordedCount,missingCount:row.missingCount,detailComplete:row.detailComplete,
      recordedAppliedMinor:row.recordedAppliedMinor,missingAppliedMinor:row.missingAppliedMinor,
      recordedReceivedMinor:row.recordedReceivedMinor,recordedChangeMinor:row.recordedChangeMinor}));
  }
  if(base.sales.currencies.some(s=>s.completedCashMinor!=='0' && !completed.has(s.currency+':'+s.minorDigits)))
    throw new PosApiFailure('INVALID_RESPONSE');
  return Object.freeze({...base,cashFunding:Object.freeze(cashFunding)});
}

function decodeFinancialReview(value: unknown,input: FinancialReviewQuery,page:number,limit:number):FinancialReviewPage {
  if(!strictObject(value,['merchantId','storeId','page','hasNext','entries']) ||
      typeof value.merchantId!=='string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase()!==input.merchantId.toLowerCase() ||
      typeof value.storeId!=='string' || !UUID.test(value.storeId) ||
      value.storeId.toLowerCase()!==input.storeId.toLowerCase() ||
      value.page!==page || typeof value.hasNext!=='boolean' || !Array.isArray(value.entries) ||
      value.entries.length>limit || (value.hasNext && (page===1000 || value.entries.length!==limit)))
    throw new PosApiFailure('INVALID_RESPONSE');
  const seen=new Set<string>();
  const entries:FinancialReviewEntry[]=value.entries.map((row:unknown)=>{
    if(!strictObject(row,['requestId','kind','requestedAt','expiresAt','currency','minorDigits',
        'requestedAmountMinor','lineCount','quantity']) ||
        typeof row.requestId!=='string' || !UUID.test(row.requestId) ||
        (row.kind!=='LOCAL_CANCEL' && row.kind!=='ITEM_REFUND') ||
        !validIsoDate(row.requestedAt) || !validIsoDate(row.expiresAt) ||
        Date.parse(row.expiresAt)-Date.parse(row.requestedAt)!==300000 ||
        typeof row.currency!=='string' || !/^[A-Z]{3}$/.test(row.currency) ||
        typeof row.minorDigits!=='number' || !Number.isInteger(row.minorDigits) || row.minorDigits<0 || row.minorDigits>3 ||
        !nonnegativeLong(row.requestedAmountMinor) ||
        typeof row.lineCount!=='number' || !Number.isSafeInteger(row.lineCount) || row.lineCount<0 || row.lineCount>500 ||
        typeof row.quantity!=='number' || !Number.isSafeInteger(row.quantity) || row.quantity<0 || row.quantity>50000000 ||
        (row.kind==='LOCAL_CANCEL' && (row.requestedAmountMinor!=='0' || row.lineCount!==0 || row.quantity!==0)) ||
        (row.kind==='ITEM_REFUND' && (row.requestedAmountMinor==='0' || row.lineCount===0 ||
          row.quantity<row.lineCount || row.quantity>row.lineCount*100000)) ||
        seen.has(row.requestId.toLowerCase()))throw new PosApiFailure('INVALID_RESPONSE');
    seen.add(row.requestId.toLowerCase());
    return row as unknown as FinancialReviewEntry;
  });
  return {merchantId:value.merchantId,storeId:value.storeId,page,hasNext:value.hasNext,entries};
}

function financialDetailScope(input:FinancialDetailQuery):string {
  if(!input || ![input.merchantId,input.storeId,input.requestId].every(v=>typeof v==='string' && UUID.test(v)))
    throw new PosApiFailure('CONFIGURATION');
  return '?merchantId='+encodeURIComponent(input.merchantId)+'&storeId='+encodeURIComponent(input.storeId);
}
function decodeFinancialDetail(value:unknown,input:FinancialDetailQuery):FinancialReviewDetail {
  if(!strictObject(value,['merchantId','storeId','preview','lines']) || !Array.isArray(value.lines) || value.lines.length>500)
    throw new PosApiFailure('INVALID_RESPONSE');
  const page=decodeFinancialReview({merchantId:value.merchantId,storeId:value.storeId,page:0,hasNext:false,
    entries:[value.preview]},input,0,1);
  const preview=page.entries[0];
  if(preview.requestId.toLowerCase()!==input.requestId.toLowerCase() || value.lines.length!==preview.lineCount)
    throw new PosApiFailure('INVALID_RESPONSE');
  let previous=-1,total=0;
  const lines:FinancialReviewLine[]=value.lines.map((row:unknown)=>{
    if(!strictObject(row,['lineIndex','barcode','stockCode','soldQuantity','requestedQuantity']) ||
        typeof row.lineIndex!=='number' || !Number.isSafeInteger(row.lineIndex) || row.lineIndex<=previous || row.lineIndex>499 ||
        typeof row.barcode!=='string' || !/^[A-Za-z0-9._-]{1,64}$/.test(row.barcode) ||
        typeof row.stockCode!=='string' || !/^[A-Za-z0-9._-]{1,128}$/.test(row.stockCode) ||
        typeof row.soldQuantity!=='number' || !Number.isSafeInteger(row.soldQuantity) || row.soldQuantity<1 || row.soldQuantity>100000 ||
        typeof row.requestedQuantity!=='number' || !Number.isSafeInteger(row.requestedQuantity) ||
        row.requestedQuantity<1 || row.requestedQuantity>row.soldQuantity)
      throw new PosApiFailure('INVALID_RESPONSE');
    previous=row.lineIndex;total+=row.requestedQuantity;
    return row as unknown as FinancialReviewLine;
  });
  if(total!==preview.quantity)throw new PosApiFailure('INVALID_RESPONSE');
  return {merchantId:page.merchantId,storeId:page.storeId,preview,lines};
}

function checkedInternalAdminScope(input: InternalProductAdminQuery): void {
  if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
      typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
      typeof input.productId !== 'string' || !UUID.test(input.productId)) {
    throw new PosApiFailure('CONFIGURATION');
  }
  verifiedAccessToken(input.accessToken);
}
function validInternalVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function decodeInternalAdminDetail(value: unknown,
    input: InternalProductAdminQuery): InternalProductAdminDetail {
  if (!strictObject(value, ['id', 'merchantId', 'sku', 'description', 'active', 'version']) ||
      typeof value.id !== 'string' || !UUID.test(value.id) ||
      value.id.toLowerCase() !== input.productId.toLowerCase() ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
      typeof value.sku !== 'string' || !BARCODE.test(value.sku) ||
      !isValidInternalCatalogLabel(value.description, 200) ||
      typeof value.active !== 'boolean' || !validInternalVersion(value.version)) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {
    id: value.id, merchantId: value.merchantId,
    sku: value.sku, description: value.description,
    active: value.active, version: value.version,
  };
}

const LONG_MAX_DECIMAL = '9223372036854775807';
const DRAFT_CURRENCY = /^[A-Z]{3}$/;
function canonicalDraftLong(value: unknown, allowZero: boolean): value is string {
  if (typeof value !== 'string' ||
      !(allowZero ? /^(0|[1-9][0-9]{0,18})$/ : /^[1-9][0-9]{0,18}$/).test(value)) {
    return false;
  }
  return value.length < LONG_MAX_DECIMAL.length ||
    (value.length === LONG_MAX_DECIMAL.length && value <= LONG_MAX_DECIMAL);
}
/** Decimal increment without BigInt or lossy JS Number conversion. */
function incrementDraftVersion(value: string): string | null {
  if (!canonicalDraftLong(value, true) || value === LONG_MAX_DECIMAL) return null;
  const digits = value.split('');
  let carry = 1;
  for (let i = digits.length - 1; i >= 0 && carry; i--) {
    const digit = digits[i].charCodeAt(0) - 48 + carry;
    digits[i] = String(digit % 10);
    carry = digit >= 10 ? 1 : 0;
  }
  return (carry ? '1' : '') + digits.join('');
}
function priceDraftScope(input: InternalPriceDraftScope): void {
  if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
      typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
    throw new PosApiFailure('CONFIGURATION');
  }
  verifiedAccessToken(input.accessToken);
}
function decodePriceDraft(value: unknown, input: InternalPriceDraftScope,
    expected: Readonly<{draftId?: string; productId?: string; currencyCode?: string}>):
    InternalPriceDraftView {
  if (!strictObject(value, [
    'id', 'merchantId', 'storeId', 'productId', 'currencyCode',
    'minorDigits', 'unitPriceMinor', 'version', 'state',
  ]) ||
      typeof value.id !== 'string' || !UUID.test(value.id) ||
      (expected.draftId && value.id.toLowerCase() !== expected.draftId.toLowerCase()) ||
      typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
      value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
      typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
      value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
      typeof value.productId !== 'string' || !UUID.test(value.productId) ||
      (expected.productId && value.productId.toLowerCase() !== expected.productId.toLowerCase()) ||
      typeof value.currencyCode !== 'string' || !DRAFT_CURRENCY.test(value.currencyCode) ||
      (expected.currencyCode && value.currencyCode !== expected.currencyCode) ||
      !Number.isSafeInteger(value.minorDigits) || (value.minorDigits as number) < 0 ||
      (value.minorDigits as number) > 3 ||
      !canonicalDraftLong(value.unitPriceMinor, false) ||
      !canonicalDraftLong(value.version, true) || value.state !== 'DRAFT') {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {
    id: value.id, merchantId: value.merchantId, storeId: value.storeId,
    productId: value.productId, currencyCode: value.currencyCode,
    minorDigits: value.minorDigits as number, unitPriceMinor: value.unitPriceMinor,
    version: value.version, state: 'DRAFT',
  };
}

export function createPosApiClient(options: PosApiOptions) {
  const origin = validatedBaseUrl(options.baseUrl, options.allowHttpLoopback === true);
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 60000) {
    throw new PosApiFailure('CONFIGURATION');
  }
  const transport: HttpTransport = options.transport ?? fetch;

  type GetPath = '/api/v1/internal-unit-conversion-proposals' |
    `/api/v1/internal-unit-conversion-proposals/${string}` |
    '/api/v1/internal-unit-proposals' | '/api/v1/internal-stock-count-proposals' | '/api/v1/internal-stock-count-proposals/compare' | '/api/v1/internal-category-proposals' | `/api/v1/internal-category-proposals/products/${string}` | `/api/v1/internal-category-proposals/${string}/products` | `/api/v1/internal-category-proposals/${string}/reviews` | `/api/v1/internal-category-proposals/${string}/reviews/${string}` | '/api/v1/internal-price-drafts' | `/api/v1/internal-price-drafts/${string}` |
    `/api/v1/internal-catalog/products/${string}` |
    '/api/v1/system/ping' | '/api/v1/auth/me' | '/api/v1/auth/context' |
    '/api/v1/catalog/items/lookup' | '/api/v1/internal-catalog/items/lookup' |
    '/api/v1/internal-catalog/items/search' |
    '/api/v1/internal-catalog/products' | '/api/v1/terminals/eligible' |
    '/api/v1/identity-drafts' | '/api/v1/identity-drafts/recent' |
    `/api/v1/identity-drafts/${string}` | `/api/v1/merchants/${string}/operators` |
    `/api/v1/merchants/${string}/audit-events` | '/api/v1/reconciliation/open-cases' | '/api/v1/reports/day-sales' | '/api/v1/reports/day-sales-with-refunds' | '/api/v1/reports/day-sales-with-refunds-and-cash' | '/api/v1/sale-recovery/status' | '/api/v1/sale-recovery/reconciliation' | '/api/v1/sale-recovery/evidence' | '/api/v1/sale-recovery/review-requests' | `/api/v1/sale-recovery/review-requests/${string}` | '/api/v1/financial-actions/history' | '/api/v1/financial-actions/pending' | `/api/v1/financial-actions/pending/${string}`;
  type PostPath = `/api/v1/internal-category-proposals/${string}/reviews` | '/api/v1/internal-unit-proposals' | '/api/v1/internal-stock-count-proposals' | `/api/v1/internal-category-proposals/products/${string}` | '/api/v1/internal-category-proposals' | '/api/v1/auth/password-login' | '/api/v1/auth/logout' |
    '/api/v1/identity-drafts' | '/api/v1/internal-catalog/products' |
    '/api/v1/internal-price-drafts' |
    `/api/v1/internal-catalog/products/${string}/disable` | `/api/v1/financial-actions/pending/${string}/reject` | `/api/v1/sale-recovery/review-requests/${string}/submit`;
  type PatchPath = `/api/v1/internal-price-drafts/${string}` |
    `/api/v1/internal-catalog/products/${string}`;
  type PutPath = `/api/v1/identity-drafts/${string}`;
  type DeletePath = `/api/v1/identity-drafts/${string}`;

  async function request(
    path: GetPath | PostPath | PatchPath | PutPath | DeletePath,
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    token?: string, payload?: unknown,
    expectedStatus: 200 | 201 | 204 | Readonly<{
      statuses: readonly (200 | 201)[];
      matches: (status: number, value: unknown) => boolean;
    }> = 200,
    query = '',
    requiredResponseHeader?: Readonly<{name: string; value: string}>,
  ): Promise<unknown> {
    // Build/validate headers before creating a timer. Invalid synchronous
    // credentials must not leave an orphan timer and unhandled rejection.
    const headers: Record<string, string> = {Accept: 'application/json'};
    // OWNER roster and audit data must never be stored by HTTP intermediaries.
    // The server independently returns Cache-Control: no-store as well.
    if (method === 'GET' && (path.startsWith('/api/v1/merchants/') || path.startsWith('/api/v1/internal-price-drafts') || path.startsWith('/api/v1/internal-category-proposals') || path.startsWith('/api/v1/internal-unit-proposals') || path.startsWith('/api/v1/internal-unit-conversion-proposals') || path.startsWith('/api/v1/internal-stock-count-proposals') || path.startsWith('/api/v1/internal-catalog/products') || path.startsWith('/api/v1/internal-catalog/items/') || path === '/api/v1/reports/day-sales' || path === '/api/v1/reports/day-sales-with-refunds' || path === '/api/v1/reports/day-sales-with-refunds-and-cash' || path.startsWith('/api/v1/sale-recovery/') || path === '/api/v1/financial-actions/history' || path === '/api/v1/financial-actions/pending' || path.startsWith('/api/v1/financial-actions/pending/')) ||
        (method === 'PATCH' && (path.startsWith('/api/v1/internal-price-drafts/') || path.startsWith('/api/v1/internal-catalog/products/'))) ||
        (method === 'POST' && (path.startsWith('/api/v1/internal-unit-proposals') || path.startsWith('/api/v1/internal-stock-count-proposals') || path.startsWith('/api/v1/internal-category-proposals') || path.startsWith('/api/v1/internal-price-drafts') || path.startsWith('/api/v1/internal-catalog/products') || path.startsWith('/api/v1/financial-actions/pending/') || path.startsWith('/api/v1/sale-recovery/review-requests/')))) {
      headers['Cache-Control'] = 'no-store';
    }
    if (token !== undefined) headers.Authorization = 'Bearer ' + verifiedAccessToken(token);
    if (payload !== undefined) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    // Abort is best-effort; one hard deadline also covers native fetch and JSON.
    // A timed-out write has UNKNOWN remote outcome and is never resent here.
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        controller.abort();
        reject(new PosApiFailure('TIMEOUT'));
      }, timeoutMs);
    });
    try {
      let response: HttpResponse;
      try {
        response = await Promise.race([transport(origin + path + query, {
          method, headers, redirect: 'error', signal: controller.signal,
          ...(payload === undefined ? {} : {body: JSON.stringify(payload)}),
        }), deadline]);
      } catch {
        throw new PosApiFailure(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_UNAVAILABLE');
      }
      const diagnosticRequestId = serverDiagnosticId(response);
      if (response.status === 401) {
        throw new PosApiFailure('UNAUTHORIZED', 401, diagnosticRequestId);
      }
      if (response.status === 403) {
        throw new PosApiFailure('FORBIDDEN', 403, diagnosticRequestId);
      }
      if (!response.ok || (typeof expectedStatus === 'number'
        ? response.status !== expectedStatus
        : !expectedStatus.statuses.some(status => status === response.status))) {
        throw new PosApiFailure('HTTP_ERROR', response.status, diagnosticRequestId);
      }
      if (expectedStatus === 204) return undefined;
      try {
        // Validate an opt-in success contract before consuming any response body.
        // Missing/throwing native headers cannot silently widen a filtered read.
        if (requiredResponseHeader &&
            response.headers?.get(requiredResponseHeader.name) !== requiredResponseHeader.value) {
          throw new PosApiFailure('INVALID_RESPONSE', undefined, diagnosticRequestId);
        }
        const result = await Promise.race([response.json(), deadline]);
        if (controller.signal.aborted) {
          throw new PosApiFailure('TIMEOUT', undefined, diagnosticRequestId);
        }
        if (typeof expectedStatus !== 'number' &&
            !expectedStatus.matches(response.status, result)) {
          throw new PosApiFailure('INVALID_RESPONSE', undefined, diagnosticRequestId);
        }
        return result;
      } catch (error) {
        if (error instanceof PosApiFailure) {
          if (error.kind === 'TIMEOUT') {
            throw new PosApiFailure('TIMEOUT', undefined, diagnosticRequestId);
          }
          throw error;
        }
        throw new PosApiFailure(
          controller.signal.aborted ? 'TIMEOUT' : 'INVALID_RESPONSE',
          undefined, diagnosticRequestId,
        );
      }
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
    }
  }

  function get(path: GetPath, token?: string): Promise<unknown> {
    return request(path, 'GET', token);
  }

  function validPasswordRequest(email: string, password: string): boolean {
    return typeof email === 'string' && email.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      typeof password === 'string' && password.length > 0 && password.length <= 256;
  }

  function decodePasswordSession(value: unknown): PosPasswordSession {
    if (!strictObject(value, ['accessToken', 'accessTokenExpiresAt', 'user']) ||
        typeof value.accessToken !== 'string' || !value.accessToken.trim() ||
        value.accessToken.length > 8192 || /[\s]/.test(value.accessToken) ||
        typeof value.accessTokenExpiresAt !== 'string' ||
        !Number.isFinite(Date.parse(value.accessTokenExpiresAt)) ||
        Date.parse(value.accessTokenExpiresAt) <= Date.now() ||
        !strictObject(value.user, ['id', 'displayName']) ||
        typeof value.user.id !== 'string' || !UUID.test(value.user.id) ||
        !validText(value.user.displayName, 160)) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    return {
      accessToken: value.accessToken,
      accessTokenExpiresAt: value.accessTokenExpiresAt,
      user: {id: value.user.id, displayName: value.user.displayName},
    };
  }

  return Object.freeze({
    async ping(): Promise<SystemPing> {
      const value = await get('/api/v1/system/ping');
      if (!strictObject(value, ['status']) || value.status !== 'UP') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {status: 'UP'};
    },
    async me(accessToken: string): Promise<CurrentPosUser> {
      const value = await get('/api/v1/auth/me', verifiedAccessToken(accessToken));
      if (!strictObject(value, ['id', 'displayName']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.displayName !== 'string' || !value.displayName.trim() ||
          value.displayName.length > 160) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, displayName: value.displayName};
    },
    /**
     * Read-only context after identity-login has already established a session.
     * Does not obtain tokens or unlock a terminal or financial UI.
     */
    async context(accessToken: string): Promise<CurrentPosContext> {
      const value = await get('/api/v1/auth/context', verifiedAccessToken(accessToken));
      return decodePosContext(value);
    },
    /**
     * One explicit administrative identity-only write, never a financial flow.
     * No retry, fallback provider, or unverified price/stock authority.
     */
    async registerInternalProduct(input: InternalProductRegistration): Promise<InternalRegisteredProduct> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          !BARCODE.test(input.sku) || !BARCODE.test(input.barcode) ||
          !isValidInternalCatalogLabel(input.description, 200)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const body = {
        merchantId: input.merchantId, storeId: input.storeId, sku: input.sku,
        description: input.description, barcode: input.barcode,
      };
      const value = await request('/api/v1/internal-catalog/products', 'POST',
        verifiedAccessToken(input.accessToken), body, 201);
      if (!strictObject(value, ['id', 'merchantId', 'sku', 'description', 'barcode']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          value.sku !== input.sku || value.description !== input.description ||
          value.barcode !== input.barcode) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, merchantId: value.merchantId,
        sku: input.sku, description: input.description, barcode: input.barcode};
    },
    /**
     * Identity-only INTERNAL admin GET, never a finance/source selection.
     * No local cached authority: every page uses current verified bearer.
     */
    async listInternalProducts(input: InternalProductListQuery): Promise<InternalProductListPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const searchQuery = input.query;
      if (searchQuery !== undefined &&
          (!isValidCatalogSearchText(searchQuery) || searchQuery !== searchQuery.trim())) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit)) +
        (searchQuery ? '&query=' + encodeURIComponent(searchQuery) : '');
      const value = await request('/api/v1/internal-catalog/products', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeInternalIdentityProductPage(value, input, page, limit);
    },


    /**
     * Manual manager-only GET of historical, unverified rational proposals.
     * Originating store may differ under the same merchant, never approved.
     */
    async listInternalUnitConversionProposals(
      input: InternalUnitConversionQuery,
    ): Promise<InternalUnitConversionPage> {
      if (!input || typeof input.merchantId !== 'string' ||
          !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request('/api/v1/internal-unit-conversion-proposals',
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'page', 'limit',
          'hasNext', 'candidates']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          value.page !== page || value.limit !== limit ||
          typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.candidates) || value.candidates.length > limit ||
          (value.hasNext && (page === 1000 || value.candidates.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const ids = new Set<string>();
      const pairs = new Set<string>();
      const candidates: InternalUnverifiedUnitConversionCandidate[] =
        value.candidates.map((item: unknown) => {
          const decoded = decodeUnverifiedUnitConversion(item, input.merchantId);
          const id = decoded.id.toLowerCase();
          const pair = decoded.lowerUnitId.toLowerCase() + '/' +
            decoded.upperUnitId.toLowerCase();
          if (ids.has(id) || pairs.has(pair)) throw new PosApiFailure('INVALID_RESPONSE');
          ids.add(id);
          pairs.add(pair);
          return decoded;
        });
      return {merchantId: input.merchantId, storeId: input.storeId,
        page, limit, hasNext: value.hasNext, candidates};
    },

    /** Voluntary one-record read, never a conversion action. */
    async getInternalUnitConversionProposal(
      input: InternalUnitConversionDetailQuery,
    ): Promise<InternalUnverifiedUnitConversionCandidate> {
      if (!input || typeof input.merchantId !== 'string' ||
          !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.id !== 'string' || !UUID.test(input.id)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId);
      const value = await request(
        `/api/v1/internal-unit-conversion-proposals/${encodeURIComponent(input.id)}`,
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      const decoded = decodeUnverifiedUnitConversion(value, input.merchantId);
      if (decoded.id.toLowerCase() !== input.id.toLowerCase()) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return decoded;
    },

    /**
     * Explicit privileged read of merchant-wide UNVERIFIED unit definitions.
     * Store-scoped authorization comes only from the backend service.
     * No approved conversion, stock or cash register measurement is inferred.
     */
    async listInternalUnitProposals(
      input: InternalUnitProposalQuery,
    ): Promise<InternalUnitProposalPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request('/api/v1/internal-unit-proposals', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'page', 'limit',
          'hasNext', 'units']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          value.page !== page || value.limit !== limit ||
          typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.units) || value.units.length > limit ||
          (value.hasNext && (page === 1000 || value.units.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const ids = new Set<string>();
      const codes = new Set<string>();
      const units: InternalUnverifiedUnitProposal[] =
        value.units.map((item: unknown) => {
          if (!strictObject(item, ['id', 'merchantId', 'originStoreId',
              'unitCode', 'dimension', 'proposedFractionalDigits', 'status']) ||
              typeof item.id !== 'string' || !UUID.test(item.id) ||
              ids.has(item.id.toLowerCase()) ||
              typeof item.merchantId !== 'string' || !UUID.test(item.merchantId) ||
              item.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
              typeof item.originStoreId !== 'string' || !UUID.test(item.originStoreId) ||
              typeof item.unitCode !== 'string' ||
              !/^[A-Z][A-Z0-9_-]{0,15}$/.test(item.unitCode) ||
              codes.has(item.unitCode) ||
              (item.dimension !== 'COUNT' && item.dimension !== 'MASS' &&
               item.dimension !== 'VOLUME') ||
              typeof item.proposedFractionalDigits !== 'number' ||
              !Number.isSafeInteger(item.proposedFractionalDigits) ||
              item.proposedFractionalDigits < 0 ||
              item.proposedFractionalDigits > 6 ||
              item.status !== 'PROPOSED_UNVERIFIED') {
            throw new PosApiFailure('INVALID_RESPONSE');
          }
          ids.add(item.id.toLowerCase());
          codes.add(item.unitCode);
          return {id: item.id, merchantId: input.merchantId,
            originStoreId: item.originStoreId, unitCode: item.unitCode,
            dimension: item.dimension, proposedFractionalDigits: item.proposedFractionalDigits,
            status: 'PROPOSED_UNVERIFIED'};
        });
      return {merchantId: input.merchantId, storeId: input.storeId,
        page, limit, hasNext: value.hasNext, units};
    },

    /**
     * One manual UNVERIFIED stock count OBSERVATION, not an inventory balance.
     * Never auto-retry an uncertain append-only write.
     */
    async proposeInternalStockObservation(
      input: InternalStockObservationCreate,
    ): Promise<InternalUnverifiedStockObservation> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.productId !== 'string' || !UUID.test(input.productId) ||
          typeof input.unitProposalId !== 'string' || !UUID.test(input.unitProposalId) ||
          typeof input.quantityAtoms !== 'number' ||
          !Number.isSafeInteger(input.quantityAtoms) ||
          input.quantityAtoms < 0 || input.quantityAtoms > 1000000000000) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const body = {merchantId: input.merchantId, storeId: input.storeId,
        productId: input.productId, unitProposalId: input.unitProposalId,
        quantityAtoms: input.quantityAtoms};
      const value = await request('/api/v1/internal-stock-count-proposals', 'POST',
        verifiedAccessToken(input.accessToken), body, 201);
      if (!strictObject(value, ['id', 'merchantId', 'storeId',
          'productId', 'unitProposalId', 'quantityAtoms', 'status']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          typeof value.productId !== 'string' || !UUID.test(value.productId) ||
          value.productId.toLowerCase() !== input.productId.toLowerCase() ||
          typeof value.unitProposalId !== 'string' || !UUID.test(value.unitProposalId) ||
          value.unitProposalId.toLowerCase() !== input.unitProposalId.toLowerCase() ||
          value.quantityAtoms !== input.quantityAtoms ||
          value.status !== 'PROPOSED_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, merchantId: input.merchantId, storeId: input.storeId,
        productId: input.productId, unitProposalId: input.unitProposalId,
        quantityAtoms: input.quantityAtoms, status: 'PROPOSED_UNVERIFIED'};
    },

    /**
     * Opt-in manager read of TWO historical, same-dimension UNVERIFIED counts.
     * It cannot reserve, adjust, reconcile, sell or approve live inventory.
     */
    async compareInternalStockObservations(
      input: InternalStockObservationComparisonQuery,
    ): Promise<InternalStockObservationComparison> {
      if (!input || typeof input.merchantId !== 'string' ||
          !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.fromId !== 'string' || !UUID.test(input.fromId) ||
          typeof input.toId !== 'string' || !UUID.test(input.toId) ||
          input.fromId.toLowerCase() === input.toId.toLowerCase()) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&fromId=' + encodeURIComponent(input.fromId) +
        '&toId=' + encodeURIComponent(input.toId);
      const value = await request('/api/v1/internal-stock-count-proposals/compare',
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'productId',
          'unitProposalId', 'fromId', 'toId', 'fromCountAtoms', 'toCountAtoms',
          'deltaCountAtoms', 'status']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          typeof value.fromId !== 'string' || !UUID.test(value.fromId) ||
          value.fromId.toLowerCase() !== input.fromId.toLowerCase() ||
          typeof value.toId !== 'string' || !UUID.test(value.toId) ||
          value.toId.toLowerCase() !== input.toId.toLowerCase() ||
          typeof value.productId !== 'string' || !UUID.test(value.productId) ||
          typeof value.unitProposalId !== 'string' || !UUID.test(value.unitProposalId) ||
          typeof value.fromCountAtoms !== 'number' ||
          !Number.isSafeInteger(value.fromCountAtoms) ||
          value.fromCountAtoms < 0 || value.fromCountAtoms > 1000000000000 ||
          typeof value.toCountAtoms !== 'number' ||
          !Number.isSafeInteger(value.toCountAtoms) ||
          value.toCountAtoms < 0 || value.toCountAtoms > 1000000000000 ||
          typeof value.deltaCountAtoms !== 'number' ||
          !Number.isSafeInteger(value.deltaCountAtoms) ||
          value.deltaCountAtoms < -1000000000000 ||
          value.deltaCountAtoms > 1000000000000 ||
          value.deltaCountAtoms !== value.toCountAtoms - value.fromCountAtoms ||
          value.status !== 'COMPARISON_ONLY_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {merchantId: input.merchantId, storeId: input.storeId,
        productId: value.productId, unitProposalId: value.unitProposalId,
        fromId: input.fromId, toId: input.toId,
        fromCountAtoms: value.fromCountAtoms, toCountAtoms: value.toCountAtoms,
        deltaCountAtoms: value.deltaCountAtoms,
        status: 'COMPARISON_ONLY_UNVERIFIED'};
    },

    /**
     * Explicit read of store-specific UNVERIFIED stock observations.
     * Their quantities are NOT an approved inventory balance or availability.
     */
    async listInternalStockObservations(
      input: InternalStockObservationQuery,
    ): Promise<InternalStockObservationPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const {productId, unitProposalId} = input;
      if ((productId !== undefined || unitProposalId !== undefined) &&
          (typeof productId !== 'string' || !UUID.test(productId) ||
           typeof unitProposalId !== 'string' || !UUID.test(unitProposalId))) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit)) +
        (productId !== undefined && unitProposalId !== undefined
          ? '&productId=' + encodeURIComponent(productId) +
            '&unitProposalId=' + encodeURIComponent(unitProposalId) : '');
      const value = await request('/api/v1/internal-stock-count-proposals', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query,
        productId !== undefined
          ? {name: 'X-POS-Stock-History-Filter', value: 'exact-product-unit-v1'} : undefined);
      if (!strictObject(value, ['merchantId', 'storeId', 'page', 'limit',
          'hasNext', 'observations']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          value.page !== page || value.limit !== limit ||
          typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.observations) || value.observations.length > limit ||
          (value.hasNext && (page === 1000 || value.observations.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const ids = new Set<string>();
      const observations: InternalUnverifiedStockObservation[] =
        value.observations.map((item: unknown) => {
          if (!strictObject(item, ['id', 'merchantId', 'storeId',
              'productId', 'unitProposalId', 'quantityAtoms', 'status']) ||
              typeof item.id !== 'string' || !UUID.test(item.id) ||
              ids.has(item.id.toLowerCase()) ||
              typeof item.merchantId !== 'string' || !UUID.test(item.merchantId) ||
              item.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
              typeof item.storeId !== 'string' || !UUID.test(item.storeId) ||
              item.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
              typeof item.productId !== 'string' || !UUID.test(item.productId) ||
              typeof item.unitProposalId !== 'string' || !UUID.test(item.unitProposalId) ||
              (productId !== undefined && item.productId.toLowerCase() !== productId.toLowerCase()) ||
              (unitProposalId !== undefined && item.unitProposalId.toLowerCase() !== unitProposalId.toLowerCase()) ||
              typeof item.quantityAtoms !== 'number' ||
              !Number.isSafeInteger(item.quantityAtoms) ||
              item.quantityAtoms < 0 || item.quantityAtoms > 1000000000000 ||
              item.status !== 'PROPOSED_UNVERIFIED') {
            throw new PosApiFailure('INVALID_RESPONSE');
          }
          ids.add(item.id.toLowerCase());
          return {id: item.id, merchantId: input.merchantId,
            storeId: input.storeId, productId: item.productId,
            unitProposalId: item.unitProposalId,
            quantityAtoms: item.quantityAtoms, status: 'PROPOSED_UNVERIFIED'};
        });
      return {merchantId: input.merchantId, storeId: input.storeId,
        page, limit, hasNext: value.hasNext, observations};
    },

    /**
     * Explicit privileged admin read of merchant category PROPOSALS.
     * Not an approved taxonomy, cashier product filter or stock/price source.
     */
    async listInternalCategoryProposals(
      input: InternalCategoryProposalQuery,
    ): Promise<InternalCategoryProposalPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request('/api/v1/internal-category-proposals', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'page', 'limit', 'hasNext', 'categories']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          value.page !== page || value.limit !== limit || typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.categories) || value.categories.length > limit ||
          (value.hasNext && (page === 1000 || value.categories.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const ids = new Set<string>();
      const codes = new Set<string>();
      const categories: InternalUnverifiedCategory[] = value.categories.map((item: unknown) => {
        if (!strictObject(item, ['id', 'merchantId', 'originStoreId',
            'code', 'displayName', 'status']) ||
            typeof item.id !== 'string' || !UUID.test(item.id) ||
            ids.has(item.id.toLowerCase()) ||
            typeof item.merchantId !== 'string' || !UUID.test(item.merchantId) ||
            item.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
            typeof item.originStoreId !== 'string' || !UUID.test(item.originStoreId) ||
            typeof item.code !== 'string' || !/^[A-Z][A-Z0-9_-]{0,31}$/.test(item.code) ||
            codes.has(item.code) ||
            !isValidInternalCatalogLabel(item.displayName, 120) ||
            item.status !== 'PROPOSED_UNVERIFIED') {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        codes.add(item.code);
        return {id: item.id, merchantId: input.merchantId,
          originStoreId: item.originStoreId, code: item.code,
          displayName: item.displayName, status: 'PROPOSED_UNVERIFIED'};
      });
      return {merchantId: input.merchantId, storeId: input.storeId,
        page, limit, hasNext: value.hasNext, categories};
    },

    /**
     * Explicit read-only, manager-scoped historical product/category proposals.
     * Never promotes a proposed association to live cashier navigation.
     */
    async listInternalProductCategoryProposalHistory(
      input: InternalProductCategoryProposalHistoryQuery,
    ): Promise<InternalProductCategoryProposalHistoryPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.productId !== 'string' || !UUID.test(input.productId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const path = '/api/v1/internal-category-proposals/products/' +
        encodeURIComponent(input.productId);
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request(
        path as `/api/v1/internal-category-proposals/products/${string}`,
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'productId',
          'page', 'limit', 'hasNext', 'assignments']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          typeof value.productId !== 'string' || !UUID.test(value.productId) ||
          value.productId.toLowerCase() !== input.productId.toLowerCase() ||
          value.page !== page || value.limit !== limit ||
          typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.assignments) || value.assignments.length > limit ||
          (value.hasNext && (page === 1000 || value.assignments.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const ids = new Set<string>();
      const categoryIds = new Set<string>();
      const assignments: InternalProductCategoryProposalReceipt[] =
        value.assignments.map((item: unknown) => {
          if (!strictObject(item, ['id', 'merchantId', 'originStoreId',
              'productId', 'categoryId', 'status']) ||
              typeof item.id !== 'string' || !UUID.test(item.id) ||
              ids.has(item.id.toLowerCase()) ||
              typeof item.merchantId !== 'string' || !UUID.test(item.merchantId) ||
              item.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
              typeof item.originStoreId !== 'string' || !UUID.test(item.originStoreId) ||
              typeof item.productId !== 'string' || !UUID.test(item.productId) ||
              item.productId.toLowerCase() !== input.productId.toLowerCase() ||
              typeof item.categoryId !== 'string' || !UUID.test(item.categoryId) ||
              categoryIds.has(item.categoryId.toLowerCase()) ||
              item.status !== 'PROPOSED_UNVERIFIED') {
            throw new PosApiFailure('INVALID_RESPONSE');
          }
          ids.add(item.id.toLowerCase());
          categoryIds.add(item.categoryId.toLowerCase());
          return {id: item.id, merchantId: input.merchantId,
            originStoreId: item.originStoreId, productId: input.productId,
            categoryId: item.categoryId, status: 'PROPOSED_UNVERIFIED'};
        });
      return {merchantId: input.merchantId, storeId: input.storeId,
        productId: input.productId, page, limit, hasNext: value.hasNext,
        assignments};
    },

    /**
     * Manager read-only OWNER review EVIDENCE for a PROPOSED_UNVERIFIED category.
     * No accepted/approved taxonomy, checkout or financial right may be inferred.
     */
    async listInternalCategoryOwnerReviews(
      input: InternalCategoryReviewQuery,
    ): Promise<InternalCategoryReviewPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.categoryId !== 'string' || !UUID.test(input.categoryId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const path = '/api/v1/internal-category-proposals/' +
        encodeURIComponent(input.categoryId) + '/reviews';
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request(
        path as `/api/v1/internal-category-proposals/${string}/reviews`,
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'categoryId', 'categoryStatus',
          'page', 'limit', 'hasNext', 'reviews']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          typeof value.categoryId !== 'string' || !UUID.test(value.categoryId) ||
          value.categoryId.toLowerCase() !== input.categoryId.toLowerCase() ||
          value.categoryStatus !== 'PROPOSED_UNVERIFIED' ||
          value.page !== page || value.limit !== limit ||
          typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.reviews) || value.reviews.length > limit ||
          (value.hasNext && (page === 1000 || value.reviews.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const requestIds = new Set<string>();
      const versions = new Set<string>();
      let lastVersion = 1_000_000_000_001;
      const reviews: InternalCategoryReviewEvidence[] = value.reviews.map(
        (item: unknown) => {
          if (!strictObject(item, ['requestId', 'merchantId', 'storeId',
              'categoryId', 'version', 'decision', 'status', 'recordedAt']) ||
              typeof item.requestId !== 'string' || !UUID.test(item.requestId) ||
              requestIds.has(item.requestId.toLowerCase()) ||
              typeof item.merchantId !== 'string' || !UUID.test(item.merchantId) ||
              item.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
              typeof item.storeId !== 'string' || !UUID.test(item.storeId) ||
              typeof item.categoryId !== 'string' || !UUID.test(item.categoryId) ||
              item.categoryId.toLowerCase() !== input.categoryId.toLowerCase() ||
              typeof item.version !== 'string' ||
              !/^[1-9][0-9]{0,12}$/.test(item.version) ||
              !Number.isSafeInteger(Number(item.version)) ||
              Number(item.version) > 1_000_000_000_000 ||
              Number(item.version) >= lastVersion ||
              versions.has(item.version) ||
              (item.decision !== 'READY_FOR_FURTHER_VERIFICATION' &&
               item.decision !== 'NEEDS_REVISION') ||
              item.status !== 'REVIEW_ONLY_UNVERIFIED' ||
              !validIsoDate(item.recordedAt)) {
            throw new PosApiFailure('INVALID_RESPONSE');
          }
          lastVersion = Number(item.version);
          requestIds.add(item.requestId.toLowerCase());
          versions.add(item.version);
          return {requestId: item.requestId, merchantId: input.merchantId,
            storeId: item.storeId, categoryId: input.categoryId,
            version: item.version, decision: item.decision,
            status: 'REVIEW_ONLY_UNVERIFIED', recordedAt: item.recordedAt};
        });
      return {merchantId: input.merchantId, storeId: input.storeId,
        categoryId: input.categoryId, categoryStatus: 'PROPOSED_UNVERIFIED',
        page, limit, hasNext: value.hasNext, reviews};
    },

    /**
     * Dormant explicit OWNER review EVIDENCE submission. A future caller must
     * retain the same durable request ID and exact version across uncertainty.
     * No generation, implicit retry, publication, approval or UI action here.
     * The server enforces OWNER, independent reviewer and tenant permissions.
     */
    async submitInternalCategoryOwnerReview(
      input: InternalCategoryReviewSubmission,
    ): Promise<InternalCategoryReviewSubmissionReceipt> {
      if (!input || ![input.merchantId, input.storeId, input.categoryId, input.requestId]
          .every(id => typeof id === 'string' && id.length === 36 && UUID.test(id)) ||
          typeof input.expectedVersion !== 'string' ||
          !/^(0|[1-9][0-9]{0,11})$/.test(input.expectedVersion) ||
          String(Number(input.expectedVersion)) !== input.expectedVersion ||
          (input.decision !== 'READY_FOR_FURTHER_VERIFICATION' &&
           input.decision !== 'NEEDS_REVISION')) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const {accessToken, merchantId, storeId, categoryId, requestId, expectedVersion, decision} = input;
      const expectedNextVersion = String(Number(expectedVersion) + 1);
      const value = await request(
        `/api/v1/internal-category-proposals/${categoryId}/reviews`,
        'POST', verifiedAccessToken(accessToken), {
          merchantId, storeId, requestId, expectedVersion, decision,
        }, {
          statuses: [200, 201],
          matches: (status, result) =>
            strictObject(result, ['review', 'replayed']) &&
            result.replayed === (status === 200),
        });
      if (!strictObject(value, ['review', 'replayed']) ||
          typeof value.replayed !== 'boolean' ||
          !strictObject(value.review, ['requestId', 'merchantId', 'storeId',
            'categoryId', 'version', 'decision', 'status', 'recordedAt'])) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const review = value.review;
      if (typeof review.requestId !== 'string' ||
          review.requestId.toLowerCase() !== requestId.toLowerCase() ||
          typeof review.merchantId !== 'string' ||
          review.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          typeof review.storeId !== 'string' ||
          review.storeId.toLowerCase() !== storeId.toLowerCase() ||
          typeof review.categoryId !== 'string' ||
          review.categoryId.toLowerCase() !== categoryId.toLowerCase() ||
          review.version !== expectedNextVersion ||
          review.decision !== decision ||
          review.status !== 'REVIEW_ONLY_UNVERIFIED' ||
          !validIsoDate(review.recordedAt)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {replayed: value.replayed, review: {
        requestId: review.requestId, merchantId, storeId, categoryId,
        version: expectedNextVersion, decision,
        status: 'REVIEW_ONLY_UNVERIFIED', recordedAt: review.recordedAt,
      }};
    },

    /** Read-only independent OWNER preflight; never reserves a review or grants approval. */
    async getInternalCategoryReviewReadiness(
      input: InternalCategoryReviewReadinessQuery,
    ): Promise<InternalCategoryReviewReadiness> {
      if (!input) throw new PosApiFailure('CONFIGURATION');
      const {accessToken, merchantId, storeId, categoryId} = input;
      if (![merchantId, storeId, categoryId].every(id =>
        typeof id === 'string' && id.length === 36 && UUID.test(id))) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(merchantId) +
        '&storeId=' + encodeURIComponent(storeId);
      const value = await request(
        `/api/v1/internal-category-proposals/${categoryId}/reviews/readiness`,
        'GET', verifiedAccessToken(accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'categoryId', 'expectedVersion', 'status']) ||
          typeof value.merchantId !== 'string' ||
          value.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' ||
          value.storeId.toLowerCase() !== storeId.toLowerCase() ||
          typeof value.categoryId !== 'string' ||
          value.categoryId.toLowerCase() !== categoryId.toLowerCase() ||
          typeof value.expectedVersion !== 'string' ||
          !/^(0|[1-9][0-9]{0,11})$/.test(value.expectedVersion) ||
          String(Number(value.expectedVersion)) !== value.expectedVersion ||
          value.status !== 'REVIEW_ONLY_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {merchantId, storeId, categoryId, expectedVersion: value.expectedVersion,
        status: 'REVIEW_ONLY_UNVERIFIED'};
    },

    /**
     * Explicit original-owner receipt recovery for a durable review intent.
     * Missing evidence does not prove a failed submission. Never resubmit,
     * infer approval, or use the general review history as recovery proof.
     */
    async getOwnInternalCategoryReviewReceipt(
      input: InternalCategoryReviewSubmission,
    ): Promise<InternalCategoryReviewEvidence> {
      if (!input) throw new PosApiFailure('CONFIGURATION');
      const {accessToken, merchantId, storeId, categoryId, requestId, expectedVersion, decision} = input;
      if (![merchantId, storeId, categoryId, requestId]
          .every(id => typeof id === 'string' && id.length === 36 && UUID.test(id)) ||
          typeof expectedVersion !== 'string' ||
          !/^(0|[1-9][0-9]{0,11})$/.test(expectedVersion) ||
          String(Number(expectedVersion)) !== expectedVersion ||
          (decision !== 'READY_FOR_FURTHER_VERIFICATION' &&
           decision !== 'NEEDS_REVISION')) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const nextVersion = String(Number(expectedVersion) + 1);
      const query = '?merchantId=' + encodeURIComponent(merchantId) +
        '&storeId=' + encodeURIComponent(storeId);
      const value = await request(
        `/api/v1/internal-category-proposals/${categoryId}/reviews/${requestId}`,
        'GET', verifiedAccessToken(accessToken), undefined, 200, query);
      if (!strictObject(value, ['requestId', 'merchantId', 'storeId', 'categoryId',
          'version', 'decision', 'status', 'recordedAt']) ||
          typeof value.requestId !== 'string' ||
          value.requestId.toLowerCase() !== requestId.toLowerCase() ||
          typeof value.merchantId !== 'string' ||
          value.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' ||
          value.storeId.toLowerCase() !== storeId.toLowerCase() ||
          typeof value.categoryId !== 'string' ||
          value.categoryId.toLowerCase() !== categoryId.toLowerCase() ||
          value.version !== nextVersion || value.decision !== decision ||
          value.status !== 'REVIEW_ONLY_UNVERIFIED' || !validIsoDate(value.recordedAt)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {requestId: value.requestId, merchantId, storeId, categoryId,
        version: nextVersion, decision, status: 'REVIEW_ONLY_UNVERIFIED',
        recordedAt: value.recordedAt};
    },

    /**
     * Manual privileged GET of active product identities attached to a category
     * PROPOSAL, never approved merchant taxonomy or cashier stock/price.
     */
    async listInternalCategoryProposalProducts(
      input: InternalCategoryProposalProductQuery,
    ): Promise<InternalCategoryProposalProductPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.categoryId !== 'string' || !UUID.test(input.categoryId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const path = '/api/v1/internal-category-proposals/' +
        encodeURIComponent(input.categoryId) + '/products';
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request(
        path as `/api/v1/internal-category-proposals/${string}/products`,
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      if (!strictObject(value, ['merchantId', 'storeId', 'categoryId',
          'status', 'page', 'limit', 'hasNext', 'products']) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.storeId !== 'string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase() !== input.storeId.toLowerCase() ||
          typeof value.categoryId !== 'string' || !UUID.test(value.categoryId) ||
          value.categoryId.toLowerCase() !== input.categoryId.toLowerCase() ||
          value.status !== 'PROPOSED_UNVERIFIED' ||
          value.page !== page || value.limit !== limit ||
          typeof value.hasNext !== 'boolean' ||
          !Array.isArray(value.products) || value.products.length > limit ||
          (value.hasNext && (page === 1000 || value.products.length !== limit))) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const proposalIds = new Set<string>();
      const productIds = new Set<string>();
      const products: InternalCategoryProposalProductIdentity[] =
        value.products.map((item: unknown) => {
          if (!strictObject(item, ['proposalId', 'originStoreId',
              'productId', 'sku', 'description', 'status']) ||
              typeof item.proposalId !== 'string' || !UUID.test(item.proposalId) ||
              proposalIds.has(item.proposalId.toLowerCase()) ||
              typeof item.originStoreId !== 'string' || !UUID.test(item.originStoreId) ||
              typeof item.productId !== 'string' || !UUID.test(item.productId) ||
              productIds.has(item.productId.toLowerCase()) ||
              !validText(item.sku, 64) || item.sku !== item.sku.trim() ||
              /[\u0000-\u001f\u007f]/.test(item.sku) ||
              !isValidInternalCatalogLabel(item.description, 200) ||
              item.status !== 'PROPOSED_UNVERIFIED') {
            throw new PosApiFailure('INVALID_RESPONSE');
          }
          proposalIds.add(item.proposalId.toLowerCase());
          productIds.add(item.productId.toLowerCase());
          return {proposalId: item.proposalId, originStoreId: item.originStoreId,
            productId: item.productId, sku: item.sku,
            description: item.description, status: 'PROPOSED_UNVERIFIED'};
        });
      return {merchantId: input.merchantId, storeId: input.storeId,
        categoryId: input.categoryId, status: 'PROPOSED_UNVERIFIED',
        page, limit, hasNext: value.hasNext, products};
    },

    /**
     * Manual manager-only append of an UNVERIFIED category proposal.
     * Never automatically retry: a timeout can mean the remote write succeeded.
     */
    /**
     * Append one explicit UNVERIFIED unit definition proposal, NEVER approved
     * scale, conversion, inventory or checkout unit. No automatic retries.
     */
    async proposeInternalUnit(
      input: InternalUnitProposalCreate,
    ): Promise<InternalUnverifiedUnitProposal> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.unitCode !== 'string' ||
          !/^[A-Z][A-Z0-9_-]{0,15}$/.test(input.unitCode) ||
          (input.dimension !== 'COUNT' && input.dimension !== 'MASS' &&
           input.dimension !== 'VOLUME') ||
          typeof input.proposedFractionalDigits !== 'number' ||
          !Number.isSafeInteger(input.proposedFractionalDigits) ||
          input.proposedFractionalDigits < 0 || input.proposedFractionalDigits > 6) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const body = {merchantId: input.merchantId, storeId: input.storeId,
        unitCode: input.unitCode, dimension: input.dimension,
        proposedFractionalDigits: input.proposedFractionalDigits};
      const value = await request('/api/v1/internal-unit-proposals', 'POST',
        verifiedAccessToken(input.accessToken), body, 201);
      if (!strictObject(value, ['id', 'merchantId', 'originStoreId',
          'unitCode', 'dimension', 'proposedFractionalDigits', 'status']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.originStoreId !== 'string' || !UUID.test(value.originStoreId) ||
          value.originStoreId.toLowerCase() !== input.storeId.toLowerCase() ||
          value.unitCode !== input.unitCode ||
          value.dimension !== input.dimension ||
          value.proposedFractionalDigits !== input.proposedFractionalDigits ||
          value.status !== 'PROPOSED_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, merchantId: input.merchantId,
        originStoreId: input.storeId, unitCode: input.unitCode,
        dimension: input.dimension, proposedFractionalDigits: input.proposedFractionalDigits,
        status: 'PROPOSED_UNVERIFIED'};
    },

    async proposeInternalCategory(
      input: InternalCategoryProposalCreate,
    ): Promise<InternalUnverifiedCategory> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.code !== 'string' ||
          !/^[A-Z][A-Z0-9_-]{0,31}$/.test(input.code) ||
          !isValidInternalCatalogLabel(input.displayName, 120)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const body = {merchantId: input.merchantId, storeId: input.storeId,
        code: input.code, displayName: input.displayName};
      const value = await request('/api/v1/internal-category-proposals', 'POST',
        verifiedAccessToken(input.accessToken), body, 201);
      if (!strictObject(value, ['id', 'merchantId', 'originStoreId',
          'code', 'displayName', 'status']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.originStoreId !== 'string' || !UUID.test(value.originStoreId) ||
          value.originStoreId.toLowerCase() !== input.storeId.toLowerCase() ||
          value.code !== input.code || value.displayName !== input.displayName ||
          value.status !== 'PROPOSED_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, merchantId: input.merchantId,
        originStoreId: input.storeId, code: input.code,
        displayName: input.displayName, status: 'PROPOSED_UNVERIFIED'};
    },

    /**
     * Explicit ADMIN-only product-category proposal, never published taxonomy.
     * One HTTP POST; ambiguous writes have no automatic client replay.
     */
    async proposeInternalProductCategory(
      input: InternalProductCategoryProposalCreate,
    ): Promise<InternalProductCategoryProposalReceipt> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.productId !== 'string' || !UUID.test(input.productId) ||
          typeof input.categoryId !== 'string' || !UUID.test(input.categoryId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const path = '/api/v1/internal-category-proposals/products/' +
        encodeURIComponent(input.productId);
      const payload = {merchantId: input.merchantId, storeId: input.storeId,
        categoryId: input.categoryId};
      const value = await request(
        path as `/api/v1/internal-category-proposals/products/${string}`, 'POST',
        verifiedAccessToken(input.accessToken), payload, 201);
      if (!strictObject(value, ['id', 'merchantId', 'originStoreId',
          'productId', 'categoryId', 'status']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.merchantId !== 'string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase() !== input.merchantId.toLowerCase() ||
          typeof value.originStoreId !== 'string' || !UUID.test(value.originStoreId) ||
          value.originStoreId.toLowerCase() !== input.storeId.toLowerCase() ||
          typeof value.productId !== 'string' || !UUID.test(value.productId) ||
          value.productId.toLowerCase() !== input.productId.toLowerCase() ||
          typeof value.categoryId !== 'string' || !UUID.test(value.categoryId) ||
          value.categoryId.toLowerCase() !== input.categoryId.toLowerCase() ||
          value.status !== 'PROPOSED_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, merchantId: input.merchantId,
        originStoreId: input.storeId, productId: input.productId,
        categoryId: input.categoryId, status: 'PROPOSED_UNVERIFIED'};
    },

    /**
     * Identity-only versioned admin read. Explicitly requested by the manager.
     * Never uses a prior list row as an optimistic mutation authority.
     */
    async getInternalProductAdmin(input: InternalProductAdminQuery): Promise<InternalProductAdminDetail> {
      checkedInternalAdminScope(input);
      const path = `/api/v1/internal-catalog/products/${encodeURIComponent(input.productId)}` as const;
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId);
      const detail = decodeInternalAdminDetail(await request(path, 'GET',
        input.accessToken, undefined, 200, query), input);
      if (!detail.active) throw new PosApiFailure('INVALID_RESPONSE');
      return detail;
    },

    /**
     * No blind or automatic retry; exact expectedVersion from authenticated
     * detail read, never from unversioned list cache.
     */
    async renameInternalProduct(input: InternalProductRename): Promise<InternalProductAdminDetail> {
      checkedInternalAdminScope(input);
      if (!validInternalVersion(input.expectedVersion) ||
          !isValidInternalCatalogLabel(input.description, 200)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const body = {
        merchantId: input.merchantId, storeId: input.storeId,
        expectedVersion: input.expectedVersion, description: input.description,
      };
      const value = await request(`/api/v1/internal-catalog/products/${input.productId}`,
        'PATCH', input.accessToken, body, 200);
      const detail = decodeInternalAdminDetail(value, input);
      if (!detail.active || detail.description !== input.description ||
          detail.version !== input.expectedVersion + 1) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return detail;
    },

    /**
     * Versioned additional barcode for an existing active INTERNAL product.
     * No implicit retry after uncertain write; never reassigns old aliases,
     * infers price/stock, or uses a cached unversioned list-row version.
     */
    async addInternalProductBarcode(
      input: InternalProductBarcodeAlias,
    ): Promise<InternalProductAdminDetail> {
      checkedInternalAdminScope(input);
      if (!validInternalVersion(input.expectedVersion) ||
          input.expectedVersion === Number.MAX_SAFE_INTEGER ||
          typeof input.barcode !== 'string' || !BARCODE.test(input.barcode)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const value = await request(
        `/api/v1/internal-catalog/products/${input.productId}/barcodes`,
        'POST', input.accessToken, {
          merchantId: input.merchantId, storeId: input.storeId,
          expectedVersion: input.expectedVersion, barcode: input.barcode,
        }, 200);
      const detail = decodeInternalAdminDetail(value, input);
      if (!detail.active || detail.version !== input.expectedVersion + 1) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return detail;
    },

    /** Irreversible soft-disable; SKU and aliases stay reserved server-side. */
    async disableInternalProduct(input: InternalProductDisable): Promise<InternalProductAdminDetail> {
      checkedInternalAdminScope(input);
      if (!validInternalVersion(input.expectedVersion)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const body = {
        merchantId: input.merchantId, storeId: input.storeId,
        expectedVersion: input.expectedVersion,
      };
      const value = await request(
        `/api/v1/internal-catalog/products/${input.productId}/disable`,
        'POST', input.accessToken, body, 200);
      const detail = decodeInternalAdminDetail(value, input);
      if (detail.active || detail.version !== input.expectedVersion + 1) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return detail;
    },

    /** Administrative DRAFT only; no tax, inventory or checkout authority. */
    async createInternalPriceDraft(input: InternalPriceDraftCreate): Promise<InternalPriceDraftView> {
      priceDraftScope(input);
      if (!input || typeof input.productId !== 'string' || !UUID.test(input.productId) ||
          typeof input.currencyCode !== 'string' || !DRAFT_CURRENCY.test(input.currencyCode) ||
          !Number.isSafeInteger(input.minorDigits) || input.minorDigits < 0 ||
          input.minorDigits > 3 || !canonicalDraftLong(input.unitPriceMinor, false)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const value = await request('/api/v1/internal-price-drafts', 'POST',
        input.accessToken, {
          merchantId: input.merchantId, storeId: input.storeId,
          productId: input.productId, currencyCode: input.currencyCode,
          minorDigits: input.minorDigits, unitPriceMinor: input.unitPriceMinor,
        }, 201);
      const draft = decodePriceDraft(value, input, {
        productId: input.productId, currencyCode: input.currencyCode,
      });
      if (draft.minorDigits !== input.minorDigits ||
          draft.unitPriceMinor !== input.unitPriceMinor || draft.version !== '0') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return draft;
    },

    /** Discover existing DRAFT by scoped product + currency after app restart. */
    async findInternalPriceDraft(input: InternalPriceDraftLookup): Promise<InternalPriceDraftView> {
      priceDraftScope(input);
      if (!input || typeof input.productId !== 'string' || !UUID.test(input.productId) ||
          typeof input.currencyCode !== 'string' || !DRAFT_CURRENCY.test(input.currencyCode)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&productId=' + encodeURIComponent(input.productId) +
        '&currencyCode=' + encodeURIComponent(input.currencyCode);
      const value = await request('/api/v1/internal-price-drafts', 'GET',
        input.accessToken, undefined, 200, query);
      return decodePriceDraft(value, input, {
        productId: input.productId, currencyCode: input.currencyCode,
      });
    },

    /** Read only one unapproved DRAFT in the current merchant/store. */
    async getInternalPriceDraft(input: InternalPriceDraftById): Promise<InternalPriceDraftView> {
      priceDraftScope(input);
      if (!input || typeof input.draftId !== 'string' || !UUID.test(input.draftId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId);
      const path = ('/api/v1/internal-price-drafts/' + input.draftId) as GetPath;
      const value = await request(path, 'GET', input.accessToken, undefined, 200, query);
      return decodePriceDraft(value, input, {draftId: input.draftId});
    },

    /** Exact version, never retry uncertain PATCH or auto-publish. */
    async reviseInternalPriceDraft(input: InternalPriceDraftRevise):
      Promise<InternalPriceDraftView> {
      priceDraftScope(input);
      if (!input || typeof input.draftId !== 'string' || !UUID.test(input.draftId) ||
          !canonicalDraftLong(input.expectedVersion, true) ||
          !canonicalDraftLong(input.unitPriceMinor, false)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const nextVersion = incrementDraftVersion(input.expectedVersion);
      if (nextVersion === null) throw new PosApiFailure('CONFIGURATION');
      const path = ('/api/v1/internal-price-drafts/' + input.draftId) as PatchPath;
      const value = await request(path, 'PATCH', input.accessToken, {
          merchantId: input.merchantId, storeId: input.storeId,
          expectedVersion: input.expectedVersion, unitPriceMinor: input.unitPriceMinor,
        }, 200);
      const draft = decodePriceDraft(value, input, {draftId: input.draftId});
      if (draft.unitPriceMinor !== input.unitPriceMinor || draft.version !== nextVersion) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return draft;
    },

    /** OWNER-only same-merchant staff inventory; never grants staff or terminal powers. */
    async ownerOperatorRoster(input: OperatorRosterQuery): Promise<OperatorRosterResponse> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          (input.afterUserId !== undefined && !UUID.test(input.afterUserId))) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const limit = input.limit === undefined ? 20 : input.limit;
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?limit=' + encodeURIComponent(String(limit)) +
        (input.afterUserId === undefined ? '' :
          '&afterUserId=' + encodeURIComponent(input.afterUserId));
      const data = await request(
        `/api/v1/merchants/${encodeURIComponent(input.merchantId)}/operators`,
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeOperatorRoster(data, input.merchantId, limit, input.afterUserId);
    },
    /** Same-snapshot sales and refunds; no fallback to fabricated zero refunds. */
    async daySalesRefundReport(input: DaySalesReportQuery): Promise<DaySalesRefundReport> {
      if (!input || typeof input.merchantId!=='string' || !UUID.test(input.merchantId) ||
          typeof input.storeId!=='string' || !UUID.test(input.storeId) || !validReportDay(input.day))
        throw new PosApiFailure('CONFIGURATION');
      const query='?merchantId='+encodeURIComponent(input.merchantId)+
        '&storeId='+encodeURIComponent(input.storeId)+'&day='+encodeURIComponent(input.day);
      const value=await request('/api/v1/reports/day-sales-with-refunds','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      return decodeDaySalesRefundReport(value,input);
    },
    /** Read-only recorded cash details, no fallback to invented totals. */
    async daySalesCashReport(input:DaySalesReportQuery):Promise<DaySalesCashReport> {
      if(!input || typeof input.merchantId!=='string' || !UUID.test(input.merchantId) ||
          typeof input.storeId!=='string' || !UUID.test(input.storeId) || !validReportDay(input.day))
        throw new PosApiFailure('CONFIGURATION');
      const query='?merchantId='+encodeURIComponent(input.merchantId)+
        '&storeId='+encodeURIComponent(input.storeId)+'&day='+encodeURIComponent(input.day);
      const value=await request('/api/v1/reports/day-sales-with-refunds-and-cash','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      return decodeDaySalesCashReport(value,input);
    },
    /** Bounded reservation-day report, not settlement or fiscal closing. */
    async daySalesReport(input: DaySalesReportQuery): Promise<DaySalesReport> {
      if (!input || typeof input.merchantId!=='string' || !UUID.test(input.merchantId) ||
          typeof input.storeId!=='string' || !UUID.test(input.storeId) || !validReportDay(input.day))
        throw new PosApiFailure('CONFIGURATION');
      const query='?merchantId='+encodeURIComponent(input.merchantId)+
        '&storeId='+encodeURIComponent(input.storeId)+'&day='+encodeURIComponent(input.day);
      const value=await request('/api/v1/reports/day-sales','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      return decodeDaySalesReport(value,input);
    },
    /** Archived preview only; not proof of current financial eligibility. */
    async financialDetail(input:FinancialDetailQuery):Promise<FinancialReviewDetail> {
      const query=financialDetailScope(input);
      const value=await request(`/api/v1/financial-actions/pending/${input.requestId}`,'GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      return decodeFinancialDetail(value,input);
    },
    /** Local journal state only; APPROVED does not establish refund completion. */
    async financialDecisionStatus(input:FinancialDetailQuery):Promise<FinancialDecisionStatus> {
      const query=financialDetailScope(input);
      const value=await request(`/api/v1/financial-actions/pending/${input.requestId}/status`,'GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,['merchantId','storeId','requestId','state']) ||
          typeof value.merchantId!=='string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase()!==input.merchantId.toLowerCase() ||
          typeof value.storeId!=='string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase()!==input.storeId.toLowerCase() ||
          typeof value.requestId!=='string' || !UUID.test(value.requestId) ||
          value.requestId.toLowerCase()!==input.requestId.toLowerCase() ||
          (value.state!=='PENDING' && value.state!=='EXPIRED' &&
            value.state!=='APPROVED' && value.state!=='REJECTED'))
        throw new PosApiFailure('INVALID_RESPONSE');
      return {merchantId:value.merchantId,storeId:value.storeId,requestId:value.requestId,state:value.state};
    },
    /** Negative decision only; never automatically retried. */
    async rejectFinancialAction(input:FinancialDetailQuery):Promise<FinancialRejection> {
      const query=financialDetailScope(input);
      const value=await request(`/api/v1/financial-actions/pending/${input.requestId}/reject`,'POST',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,['requestId','duplicate']) || typeof value.requestId!=='string' ||
          !UUID.test(value.requestId) || value.requestId.toLowerCase()!==input.requestId.toLowerCase() ||
          typeof value.duplicate!=='boolean')throw new PosApiFailure('INVALID_RESPONSE');
      return {requestId:value.requestId,duplicate:value.duplicate};
    },
    /** Archived HOLD metadata, never a current provider result or release permit. */
    async saleRecoveryEvidence(input:SaleRecoveryEvidenceQuery):Promise<SaleRecoveryEvidencePage> {
      const ids=['merchantId','storeId','terminalId','clientTransactionId','caseId'] as const;
      if(!input || ids.some(k=>typeof input[k]!=='string'||!UUID.test(input[k])) ||
          !Number.isInteger(input.page)||input.page<0||input.page>1000||
          !Number.isInteger(input.limit)||input.limit<1||input.limit>50)
        throw new PosApiFailure('CONFIGURATION');
      const query='?'+ids.map(k=>k+'='+encodeURIComponent(input[k])).join('&')+
        '&page='+input.page+'&limit='+input.limit;
      const value=await request('/api/v1/sale-recovery/evidence','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,[...ids,'page','hasNext','entries'])||value.page!==input.page||
          typeof value.hasNext!=='boolean'||!Array.isArray(value.entries)||value.entries.length>input.limit||
          (value.hasNext && (input.page===1000||value.entries.length!==input.limit)))
        throw new PosApiFailure('INVALID_RESPONSE');
      for(const k of ids){
        const id=value[k];
        if(typeof id!=='string'||!UUID.test(id)||id.toLowerCase()!==input[k].toLowerCase())
          throw new PosApiFailure('INVALID_RESPONSE');
      }
      const seen=new Set<string>();
      let previous:SaleRecoveryEvidenceEntry|undefined;
      const entries=value.entries.map((entry):SaleRecoveryEvidenceEntry=>{
        if(!strictObject(entry,['evidenceId','providerKind','observation','observedAt','recordedAt','disposition'])||
            typeof entry.evidenceId!=='string'||!UUID.test(entry.evidenceId)||seen.has(entry.evidenceId.toLowerCase())||
            (entry.providerKind!=='ACQUIRER'&&entry.providerKind!=='TMS')||
            !(entry.observation==='PENDING'||(entry.providerKind==='ACQUIRER'&&
                (entry.observation==='CAPTURED'||entry.observation==='DECLINED'))||
                (entry.providerKind==='TMS'&&(entry.observation==='RECORDED'||entry.observation==='REJECTED')))||
            entry.disposition!=='HOLD'||!validIsoDate(entry.observedAt)||!validIsoDate(entry.recordedAt))
          throw new PosApiFailure('INVALID_RESPONSE');
        const [os,on]=auditInstantParts(entry.observedAt),[rs,rn]=auditInstantParts(entry.recordedAt);
        const age=(rs-os)*1e9+rn-on;
        if(age<0||age>300e9||(previous&&!auditKeyOlder(entry.recordedAt,entry.evidenceId,
            previous.recordedAt,previous.evidenceId)))throw new PosApiFailure('INVALID_RESPONSE');
        const row:SaleRecoveryEvidenceEntry={evidenceId:entry.evidenceId,providerKind:entry.providerKind,
          observation:entry.observation,observedAt:entry.observedAt,recordedAt:entry.recordedAt,disposition:'HOLD'};
        seen.add(row.evidenceId.toLowerCase());previous=row;return row;
      });
      return {merchantId:input.merchantId,storeId:input.storeId,terminalId:input.terminalId,
        clientTransactionId:input.clientTransactionId,caseId:input.caseId,page:input.page,hasNext:value.hasNext,entries};
    },
    /** Historical local HOLD requests only; never permission to release or charge. */
    async saleRecoveryReviewRequests(input:SaleRecoveryReviewQuery):Promise<SaleRecoveryReviewPage> {
      const query=reviewScopeQuery(input);
      if(!Number.isInteger(input.page)||input.page<0||input.page>1000||
          !Number.isInteger(input.limit)||input.limit<1||input.limit>50)
        throw new PosApiFailure('CONFIGURATION');
      const value=await request('/api/v1/sale-recovery/review-requests','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query+'&page='+input.page+'&limit='+input.limit);
      if(!strictObject(value,[...REVIEW_SCOPE_IDS,'page','hasNext','entries'])||value.page!==input.page||
          typeof value.hasNext!=='boolean'||!Array.isArray(value.entries)||value.entries.length>input.limit||
          (value.hasNext&&(input.page===1000||value.entries.length!==input.limit)))
        throw new PosApiFailure('INVALID_RESPONSE');
      const scope=decodeReviewScope(value,input);
      const seen=new Set<string>();
      let previous:SaleRecoveryReviewEntry|undefined;
      const entries=value.entries.map(raw=>{
        const row=decodeReviewEntry(raw);
        const key=row.requestId.toLowerCase();
        if(seen.has(key)||(previous&&!auditKeyOlder(row.requestedAt,row.requestId,previous.requestedAt,previous.requestId)))
          throw new PosApiFailure('INVALID_RESPONSE');
        seen.add(key);previous=row;return row;
      });
      return {...scope,page:input.page,hasNext:value.hasNext,entries};
    },
    /** Dormant transport. Caller must persist the exact request before dispatch; never auto-retry. */
    async submitSaleRecoveryReview(input:SaleRecoveryReviewSubmission):Promise<SaleRecoveryReviewReceipt> {
      const query=reviewScopeQuery(input);
      if(typeof input.requestId!=='string'||!UUID.test(input.requestId)||
          typeof input.evidenceId!=='string'||!UUID.test(input.evidenceId))throw new PosApiFailure('CONFIGURATION');
      const value=await request(`/api/v1/sale-recovery/review-requests/${input.requestId}/submit`,'POST',
        verifiedAccessToken(input.accessToken),undefined,200,query+'&evidenceId='+encodeURIComponent(input.evidenceId));
      if(!strictObject(value,[...REVIEW_SCOPE_IDS,'requestId','evidenceId','expiresAt','duplicate']))
        throw new PosApiFailure('INVALID_RESPONSE');
      const scope=decodeReviewScope(value,input);
      if(typeof value.requestId!=='string'||!UUID.test(value.requestId)||
          value.requestId.toLowerCase()!==input.requestId.toLowerCase()||
          typeof value.evidenceId!=='string'||!UUID.test(value.evidenceId)||
          value.evidenceId.toLowerCase()!==input.evidenceId.toLowerCase()||
          !validIsoDate(value.expiresAt)||typeof value.duplicate!=='boolean')throw new PosApiFailure('INVALID_RESPONSE');
      return {...scope,requestId:input.requestId,evidenceId:input.evidenceId,expiresAt:value.expiresAt,duplicate:value.duplicate};
    },
    async saleRecoveryReviewStatus(input:SaleRecoveryReviewScope & {requestId:string}):Promise<SaleRecoveryReviewStatus> {
      const query=reviewScopeQuery(input);
      if(typeof input.requestId!=='string'||!UUID.test(input.requestId))throw new PosApiFailure('CONFIGURATION');
      const value=await request(`/api/v1/sale-recovery/review-requests/${input.requestId}`,'GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,[...REVIEW_SCOPE_IDS,'entry']))throw new PosApiFailure('INVALID_RESPONSE');
      const scope=decodeReviewScope(value,input);
      const entry=decodeReviewEntry(value.entry);
      if(entry.requestId.toLowerCase()!==input.requestId.toLowerCase())throw new PosApiFailure('INVALID_RESPONSE');
      return {...scope,entry};
    },
    /** Existing exact OPEN case only. No case resolution, payment or journal release. */
    async saleRecoveryReconciliation(input:SaleRecoveryQuery):Promise<SaleRecoveryReconciliation> {
      const ids=['merchantId','storeId','terminalId','clientTransactionId'] as const;
      if(!input || ids.some(k=>typeof input[k]!=='string'||!UUID.test(input[k])))
        throw new PosApiFailure('CONFIGURATION');
      const query='?'+ids.map(k=>k+'='+encodeURIComponent(input[k])).join('&');
      const value=await request('/api/v1/sale-recovery/reconciliation','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,[...ids,'caseId','reason','status','openedAt']))
        throw new PosApiFailure('INVALID_RESPONSE');
      for(const k of ids){
        const id=value[k];
        if(typeof id!=='string'||!UUID.test(id)||id.toLowerCase()!==input[k].toLowerCase())
          throw new PosApiFailure('INVALID_RESPONSE');
      }
      if(typeof value.caseId!=='string'||!UUID.test(value.caseId)||
          typeof value.reason!=='string'||!RECONCILIATION_REASONS.has(value.reason)||
          value.status!=='OPEN'||!validIsoDate(value.openedAt))
        throw new PosApiFailure('INVALID_RESPONSE');
      return {merchantId:input.merchantId,storeId:input.storeId,terminalId:input.terminalId,
        clientTransactionId:input.clientTransactionId,caseId:value.caseId,
        reason:value.reason as ReconciliationReason,status:'OPEN',openedAt:value.openedAt};
    },
    /** Exact scoped local metadata only. No outcome, provider or retry authority. */
    async saleRecoveryStatus(input:SaleRecoveryQuery):Promise<SaleRecoveryStatus> {
      const ids=['merchantId','storeId','terminalId','clientTransactionId'] as const;
      const flags=['quoteBound','tenderJournalPresent','lifecycleJournalPresent','localCancellationRecorded','openReconciliation'] as const;
      if(!input || ids.some(k=>typeof input[k]!=='string' || !UUID.test(input[k])))
        throw new PosApiFailure('CONFIGURATION');
      const query='?'+ids.map(k=>k+'='+encodeURIComponent(input[k])).join('&');
      const value=await request('/api/v1/sale-recovery/status','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,[...ids,...flags]))throw new PosApiFailure('INVALID_RESPONSE');
      for(const k of ids) {
        const id=value[k];
        if(typeof id!=='string' || !UUID.test(id) || id.toLowerCase()!==input[k].toLowerCase())
          throw new PosApiFailure('INVALID_RESPONSE');
      }
      if(flags.some(k=>typeof value[k]!=='boolean'))throw new PosApiFailure('INVALID_RESPONSE');
      return {merchantId:input.merchantId,storeId:input.storeId,terminalId:input.terminalId,
        clientTransactionId:input.clientTransactionId,quoteBound:value.quoteBound===true,
        tenderJournalPresent:value.tenderJournalPresent===true,lifecycleJournalPresent:value.lifecycleJournalPresent===true,
        localCancellationRecorded:value.localCancellationRecorded===true,openReconciliation:value.openReconciliation===true};
    },
    /** Durable local history metadata; not a snapshot or payment evidence. */
    async financialHistory(input:FinancialReviewQuery):Promise<FinancialHistoryPage> {
      if(!input || typeof input.merchantId!=='string' || !UUID.test(input.merchantId) ||
          typeof input.storeId!=='string' || !UUID.test(input.storeId))throw new PosApiFailure('CONFIGURATION');
      const page=input.page??0,limit=input.limit??20;
      if(!Number.isSafeInteger(page) || page<0 || page>1000 ||
          !Number.isSafeInteger(limit) || limit<1 || limit>50)throw new PosApiFailure('CONFIGURATION');
      const query='?merchantId='+encodeURIComponent(input.merchantId)+'&storeId='+encodeURIComponent(input.storeId)+
        '&page='+String(page)+'&limit='+String(limit);
      const value=await request('/api/v1/financial-actions/history','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      if(!strictObject(value,['merchantId','storeId','page','hasNext','entries']) ||
          typeof value.merchantId!=='string' || !UUID.test(value.merchantId) ||
          value.merchantId.toLowerCase()!==input.merchantId.toLowerCase() ||
          typeof value.storeId!=='string' || !UUID.test(value.storeId) ||
          value.storeId.toLowerCase()!==input.storeId.toLowerCase() || value.page!==page ||
          typeof value.hasNext!=='boolean' || !Array.isArray(value.entries) || value.entries.length>limit ||
          (value.hasNext && (page===1000 || value.entries.length!==limit)))throw new PosApiFailure('INVALID_RESPONSE');
      const seen=new Set<string>();
      let previous=Infinity;
      const rows:FinancialHistoryEntry[]=value.entries.map((row:unknown)=>{
        if(!strictObject(row,['requestId','kind','requestedAt','state']) ||
            typeof row.requestId!=='string' || !UUID.test(row.requestId) ||
            seen.has(row.requestId.toLowerCase()) || !validIsoDate(row.requestedAt) ||
            Date.parse(row.requestedAt)>previous ||
            (row.kind!=='ITEM_REFUND' && row.kind!=='LOCAL_CANCEL') ||
            (row.state!=='PENDING' && row.state!=='EXPIRED' && row.state!=='APPROVED' && row.state!=='REJECTED'))
          throw new PosApiFailure('INVALID_RESPONSE');
        previous=Date.parse(row.requestedAt);seen.add(row.requestId.toLowerCase());
        return {requestId:row.requestId,kind:row.kind,requestedAt:row.requestedAt,state:row.state};
      });
      return {merchantId:value.merchantId,storeId:value.storeId,page,hasNext:value.hasNext,entries:rows};
    },
    /** Owner-only pending previews; no mutation or approval permission. */
    async financialReview(input: FinancialReviewQuery): Promise<FinancialReviewPage> {
      if (!input || typeof input.merchantId!=='string' || !UUID.test(input.merchantId) ||
          typeof input.storeId!=='string' || !UUID.test(input.storeId))
        throw new PosApiFailure('CONFIGURATION');
      const page=input.page??0,limit=input.limit??20;
      if(!Number.isSafeInteger(page) || page<0 || page>1000 ||
          !Number.isSafeInteger(limit) || limit<1 || limit>50)throw new PosApiFailure('CONFIGURATION');
      const query='?merchantId='+encodeURIComponent(input.merchantId)+'&storeId='+encodeURIComponent(input.storeId)+
        '&page='+String(page)+'&limit='+String(limit);
      const data=await request('/api/v1/financial-actions/pending','GET',
        verifiedAccessToken(input.accessToken),undefined,200,query);
      return decodeFinancialReview(data,input,page,limit);
    },
    /** Read-only OPEN case metadata; no provider observation or payment permission. */
    async reconciliationReview(input: ReconciliationReviewQuery): Promise<ReconciliationReviewPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&page=' + encodeURIComponent(String(page)) + '&limit=' + encodeURIComponent(String(limit));
      const data = await request('/api/v1/reconciliation/open-cases',
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeReconciliationReview(data, input, page, limit);
    },
    /** Never makes a write; current server OWNER authority is always rechecked. */
    async ownerAuditHistory(input: OwnerAuditHistoryQuery): Promise<OwnerAuditHistoryResponse> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          ((input.beforeAt === undefined) !== (input.beforeId === undefined)) ||
          (input.beforeAt !== undefined && !validIsoDate(input.beforeAt)) ||
          (input.beforeId !== undefined && !UUID.test(input.beforeId))) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?limit=' + encodeURIComponent(String(limit)) +
        (input.beforeAt === undefined ? '' :
          '&beforeAt=' + encodeURIComponent(input.beforeAt) +
          '&beforeId=' + encodeURIComponent(input.beforeId!));
      const value = await request(
        `/api/v1/merchants/${encodeURIComponent(input.merchantId)}/audit-events`,
        'GET', verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeOwnerAuditHistory(
        value, input.merchantId, limit, input.beforeAt, input.beforeId);
    },
    /** Only currently scoped and trusted terminal IDs. Fresh lookup still rechecks trust. */
    async eligibleTerminals(input: EligiblePosTerminalQuery): Promise<EligiblePosTerminalsResponse> {
      if (!input || !UUID.test(input.merchantId) || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId);
      const result = await request('/api/v1/terminals/eligible', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeEligibleTerminals(result);
    },
    /** Read-only product identity; requires server-authorized activated terminal. */
    async lookupCatalog(input: CatalogLookupQuery): Promise<CatalogIdentityResult> {
      if (!input || !UUID.test(input.merchantId) || !UUID.test(input.storeId) ||
          !UUID.test(input.terminalId) || !BARCODE.test(input.barcode)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId) +
        '&barcode=' + encodeURIComponent(input.barcode);
      const value = await request('/api/v1/catalog/items/lookup', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeCatalogIdentity(value);
    },
    /**
     * Optional INTERNAL exact-barcode lookup. This does not change the active
     * PMS-backed Kasa or Fiyat Gör paths. An active, attested terminal is
     * independently reauthorized by the backend for each read.
     */
    async lookupInternalCatalog(
      input: CatalogLookupQuery,
    ): Promise<InternalCatalogIdentityResult> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.terminalId !== 'string' || !UUID.test(input.terminalId) ||
          typeof input.barcode !== 'string' || !BARCODE.test(input.barcode)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId) +
        '&barcode=' + encodeURIComponent(input.barcode);
      const value = await request('/api/v1/internal-catalog/items/lookup', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      const result = decodeCatalogIdentity(value);
      if (result.status === 'FOUND') {
        if (result.item === null || result.item.barcode !== input.barcode ||
            !BARCODE.test(result.item.stockCode) ||
            !isValidInternalCatalogLabel(result.item.description, 200)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        return {status: 'FOUND', item: result.item};
      }
      if (result.status !== 'NOT_FOUND') throw new PosApiFailure('INVALID_RESPONSE');
      return {status: 'NOT_FOUND', item: null};
    },
    /**
     * Optional INTERNAL terminal-scoped identity-only keyword search.
     * Not wired to Kasa/PriceLookup and never a fallback to old PMS routing.
     */
    async searchInternalCatalog(
      input: InternalCatalogIdentitySearchQuery,
    ): Promise<InternalProductListPage> {
      if (!input || typeof input.merchantId !== 'string' || !UUID.test(input.merchantId) ||
          typeof input.storeId !== 'string' || !UUID.test(input.storeId) ||
          typeof input.terminalId !== 'string' || !UUID.test(input.terminalId) ||
          !isValidInternalCatalogSearchQuery(input.query)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const page = input.page ?? 0;
      const limit = input.limit ?? 20;
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000 ||
          !Number.isSafeInteger(limit) || limit < 1 || limit > 20) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId) +
        '&query=' + encodeURIComponent(input.query) +
        '&page=' + encodeURIComponent(String(page)) +
        '&limit=' + encodeURIComponent(String(limit));
      const value = await request('/api/v1/internal-catalog/items/search', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeInternalIdentityProductPage(value, input, page, limit);
    },

    /** Save identity-only draft. The initial UUID comes securely from backend. */
    async saveIdentityDraft(input: IdentityDraftSaveRequest): Promise<IdentityDraftSnapshot> {
      const token = checkedDraftScope(input);
      const items = checkedDraftLines(input.lines);
      if (input.draftId !== undefined && !UUID.test(input.draftId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      if (input.expectedVersion !== undefined &&
          (!input.draftId || !validIdentityDraftVersion(input.expectedVersion) ||
            input.expectedVersion === MAX_IDENTITY_DRAFT_VERSION)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const updating = input.expectedVersion !== undefined;
      const body = {
        ...(input.draftId === undefined ? {} : {draftId: input.draftId}),
        merchantId: input.merchantId,
        storeId: input.storeId,
        terminalId: input.terminalId,
        ...(updating ? {expectedVersion: input.expectedVersion} : {}),
        items,
      };
      const result = await request(
        updating
          ? `/api/v1/identity-drafts/${encodeURIComponent(input.draftId!)}`
          : '/api/v1/identity-drafts',
        updating ? 'PUT' : 'POST', token, body);
      const draft = requireSameDraftScope(decodeIdentityDraft(result), input, input.draftId);
      if ((updating && draft.version !== input.expectedVersion! + 1) ||
          (!updating && draft.version !== 1) ||
          draft.items.length !== items.length ||
          draft.items.some((line, index) => {
            const sent = items[index];
            return line.barcode !== sent.barcode || line.stockCode !== sent.stockCode ||
              line.description !== sent.description || line.quantity !== sent.quantity;
          })) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return draft;
    },
    /** Server already scopes by JWT author + trusted current terminal; only metadata returned. */
    async ownIdentityDraftHistory(
      input: IdentityDraftScope & {
        limit?: number; beforeUpdatedAt?: string; beforeDraftId?: string;
      },
    ): Promise<OwnIdentityDraftHistory> {
      const token = checkedDraftScope(input);
      const limit = input.limit === undefined ? 10 : input.limit;
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) {
        throw new PosApiFailure('CONFIGURATION');
      }
      let before: {updatedAt: string; draftId: string} | undefined;
      if (input.beforeUpdatedAt !== undefined || input.beforeDraftId !== undefined) {
        if (!validIsoDate(input.beforeUpdatedAt) ||
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3}|\.\d{6})?Z$/.test(input.beforeUpdatedAt) ||
            typeof input.beforeDraftId !== 'string' || !UUID.test(input.beforeDraftId)) {
          throw new PosApiFailure('CONFIGURATION');
        }
        before = {updatedAt: input.beforeUpdatedAt, draftId: input.beforeDraftId};
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId) +
        '&limit=' + encodeURIComponent(String(limit)) +
        (before ? '&beforeUpdatedAt=' + encodeURIComponent(before.updatedAt) +
          '&beforeDraftId=' + encodeURIComponent(before.draftId) : '');
      const result = await request('/api/v1/identity-drafts',
        'GET', token, undefined, 200, query);
      // A legacy server ignoring the cursor, or an out-of-order/duplicate page,
      // cannot silently present the same page as older data.
      return decodeOwnIdentityDraftHistory(result, limit, before);
    },
    /** Permanently discard ONLY an exact-revision nonmonetary owned draft. No retry. */
    async deleteIdentityDraft(
      input: IdentityDraftScope & {draftId: string; expectedVersion: number},
    ): Promise<void> {
      const token = checkedDraftScope(input);
      if (!UUID.test(input.draftId) || !validIdentityDraftVersion(input.expectedVersion)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId) +
        '&expectedVersion=' + encodeURIComponent(String(input.expectedVersion));
      await request(`/api/v1/identity-drafts/${encodeURIComponent(input.draftId)}`,
        'DELETE', token, undefined, 204, query);
    },
    /** Resume the most recent same-operator, same-terminal UNPRICED draft. */
    async recentIdentityDraft(input: IdentityDraftScope): Promise<IdentityDraftSnapshot> {
      const token = checkedDraftScope(input);
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId);
      const result = await request('/api/v1/identity-drafts/recent',
        'GET', token, undefined, 200, query);
      return requireSameDraftScope(decodeIdentityDraft(result), input);
    },
    async getIdentityDraft(input: IdentityDraftScope & {draftId: string}): Promise<IdentityDraftSnapshot> {
      const token = checkedDraftScope(input);
      if (!UUID.test(input.draftId)) throw new PosApiFailure('CONFIGURATION');
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId);
      const result = await request(
        `/api/v1/identity-drafts/${encodeURIComponent(input.draftId)}`,
        'GET', token, undefined, 200, query);
      return requireSameDraftScope(decodeIdentityDraft(result), input, input.draftId);
    },
    /** Staging only: pre-provisioned, verified email account. No refresh token. */
    async passwordLogin(email: string, password: string): Promise<PosPasswordSession> {
      if (!validPasswordRequest(email, password)) throw new PosApiFailure('CONFIGURATION');
      const value = await request('/api/v1/auth/password-login', 'POST', undefined,
        {email, password});
      return decodePasswordSession(value);
    },
    /** Explicit server logout; caller must clear volatile memory even on network failure. */
    async logout(accessToken: string): Promise<void> {
      await request('/api/v1/auth/logout', 'POST', verifiedAccessToken(accessToken),
        undefined, 204);
    },
  });
}
