import {minorAmount, minorDecimal, sameCurrency} from './exactMoney.ts';
import type {CurrencyUnit} from './exactMoney.ts';
import {decodeSplitTender, tenderSummary} from './splitTender.ts';
import type {SplitTender} from './splitTender.ts';

export type CashChangePreview = Readonly<{
  receivedMinor: string;
  appliedMinor: string;
  changeMinor: string;
  remainingMinor: string;
  wouldCoverRemaining: boolean;
  financialAuthority: 'NONE';
}>;

/**
 * Arithmetic preview only. A positive change is not a cash payout, financial
 * confirmation or permission to start a tender. The existing ledger receives
 * at most the amount owed, never the gross cash offered by the customer.
 */
export function previewCashChange(
    state: SplitTender, unit: CurrencyUnit, receivedMinor: string,
): CashChangePreview {
  const current = decodeSplitTender(state);
  const summary = tenderSummary(current);
  const remaining = minorAmount(summary.remainingMinor);
  const received = minorAmount(receivedMinor);
  if (!sameCurrency(current.currency, unit) || summary.hasOutstanding ||
      remaining === 0n || received === 0n || current.attempts.length >= 20) {
    throw new Error('Cash change preview unavailable');
  }
  const applied = received < remaining ? received : remaining;
  return Object.freeze({
    receivedMinor: minorDecimal(received),
    appliedMinor: minorDecimal(applied),
    changeMinor: minorDecimal(received - applied),
    remainingMinor: minorDecimal(remaining - applied),
    wouldCoverRemaining: applied === remaining,
    financialAuthority: 'NONE',
  });
}
