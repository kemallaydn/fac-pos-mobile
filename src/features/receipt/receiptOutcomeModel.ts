import type {PosNoticeTone} from '../../design-system/components/PosNotice';

/**
 * LEG-135: proposal for FUTURE authoritative server-derived receipt outcomes.
 * This input type is NOT itself evidence or a cryptographic trust boundary.
 * Never derive it from a local receipt code, HTTP 200, or button press.
 */
export type ReceiptPhaseProof =
  | 'NOT_STARTED'
  | 'IN_FLIGHT'
  | 'UNKNOWN'
  | 'CONFIRMED'
  | 'REJECTED';

export type ReceiptOutcomeEvidence = Readonly<{
  source: 'UNVERIFIED_LOCAL' | 'AUTHENTICATED_BACKEND';
  payment: ReceiptPhaseProof;
  tms: ReceiptPhaseProof;
  fiscal: ReceiptPhaseProof;
  receipt: ReceiptPhaseProof;
}>;

export type ReceiptOutcomeKind = 'HOLD' | 'FAILURE' | 'SUCCESS';

export type ReceiptOutcomePresentation = Readonly<{
  kind: ReceiptOutcomeKind;
  tone: PosNoticeTone;
  title: string;
  message: string;
}>;

const HOLD: ReceiptOutcomePresentation = {
  kind: 'HOLD',
  tone: 'hold',
  title: 'Fiş sonucu doğrulanmadı (HOLD)',
  message: 'Ödeme, TMS ve mali fiş ayrı ayrı doğrulanmadan tamamlandı denemez. Yeniden tahsilat yapma; yetkili mutabakat gerekir.',
};

const SUCCESS: ReceiptOutcomePresentation = {
  kind: 'SUCCESS',
  tone: 'neutral',
  title: 'Örnek: işlem aşamaları doğrulandı',
  message: 'Yalnız yetkili sunucudan bağımsız ödeme, TMS, mali kayıt ve fiş onayı gelirse başarılı durum gösterilebilir. Bu bir fiş veya ödeme makbuzu değildir.',
};

const FAILURE: ReceiptOutcomePresentation = {
  kind: 'FAILURE',
  tone: 'caution',
  title: 'Örnek: ödeme reddedildi',
  message: 'Yalnız yetkili sunucunun bağımsız ret kanıtıyla hata gösterilebilir. Yeni tahsilat otomatik başlatılmaz; işlem kaydı korunur.',
};

/**
 * Fail closed: any incomplete/ambiguous state is HOLD. A downstream error
 * after confirmed payment is NOT a safe "failed/no charge" result.
 * The presenter is disconnected from checkout until real server evidence
 * authenticity, authorization and contract are independently reviewed.
 */
export function describeReceiptOutcome(
  evidence: ReceiptOutcomeEvidence | null | undefined,
): ReceiptOutcomePresentation {
  if (!evidence || evidence.source !== 'AUTHENTICATED_BACKEND') {
    return HOLD;
  }

  if (
    evidence.payment === 'CONFIRMED' &&
    evidence.tms === 'CONFIRMED' &&
    evidence.fiscal === 'CONFIRMED' &&
    evidence.receipt === 'CONFIRMED'
  ) {
    return SUCCESS;
  }

  if (
    evidence.payment === 'REJECTED' &&
    evidence.tms === 'NOT_STARTED' &&
    evidence.fiscal === 'NOT_STARTED' &&
    evidence.receipt === 'NOT_STARTED'
  ) {
    return FAILURE;
  }

  return HOLD;
}
