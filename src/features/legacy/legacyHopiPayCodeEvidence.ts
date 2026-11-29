/**
 * LEG-075: pinned, read-only characterization of an inconsistent legacy UI code.
 *
 * The frozen mobile-sales-new Payment/utils.js calls HopiPay "13" when
 * describing the payment and recording it, but checkInput routes "11" to
 * the HopiPay modal. This model does NOT normalize those codes and is not
 * wired into an active payment screen, provider SDK, HTTP or settlement.
 */
export const LEGACY_HOPIPAY_SOURCE = Object.freeze({
  repository: 'kemallaydn/mobile-sales-new',
  commit: '6e58d67e28e2383cfb5152a43b7ae5d874d92718',
  path: 'src/screens/Payment/utils.js',
  paymentTypesCode: 13, // line 226: spentHopiPay.type
  checkInputModalCode: 11, // lines 798–800: case 11 -> show(35)
  addPaymentCode: 13, // lines 872–875: addPaymentHopiPay
  handlerDefaultCode: 13, // line 1498: handleHopiPayment({type=13})
  distinctHopiPointsCode: 10, // line 221: spentHopi.type
} as const);

export type LegacyHopiPayCodeInspection = Readonly<{
  kind: 'CONFLICT_BLOCKED' | 'OTHER_UNVERIFIED_CODE' | 'INVALID_CODE';
  /** True would require a signed, approved new-provider contract; never here. */
  providerApproved: false;
  /** No UI legacy code is a financial charge, reversal or authorization. */
  paymentAllowed: false;
}>;

/**
 * Fail-closed inspection ONLY. In particular, 11 must NOT be silently
 * rewritten to 13 (or vice versa). Even a consistent future UI map could
 * not authorize charging without server, PSP and fiscal verification.
 */
export function inspectLegacyHopiPayCode(
  value: unknown,
): LegacyHopiPayCodeInspection {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    return {
      kind: 'INVALID_CODE',
      providerApproved: false,
      paymentAllowed: false,
    };
  }

  if (value === LEGACY_HOPIPAY_SOURCE.paymentTypesCode ||
      value === LEGACY_HOPIPAY_SOURCE.checkInputModalCode) {
    return {
      kind: 'CONFLICT_BLOCKED',
      providerApproved: false,
      paymentAllowed: false,
    };
  }

  return {
    kind: 'OTHER_UNVERIFIED_CODE',
    providerApproved: false,
    paymentAllowed: false,
  };
}
