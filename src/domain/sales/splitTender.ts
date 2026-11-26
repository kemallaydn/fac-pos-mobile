import {canonicalUuid, currencyUnit, minorAmount, minorDecimal, sameCurrency} from './exactMoney.ts';
import type {CurrencyUnit} from './exactMoney.ts';

export type TenderOutcome = 'IN_FLIGHT' | 'UNKNOWN' | 'CONFIRMED' | 'DECLINED';
export type TenderMethod = 'CASH' | 'CARD';
export type TenderAttempt = Readonly<{id: string; method: TenderMethod; requestedMinor: string;
  outcome: TenderOutcome; evidenceId: string | null}>;
export type SplitTender = Readonly<{currency: CurrencyUnit; totalMinor: string; attempts: readonly TenderAttempt[]}>;

function invalid(): never { throw new Error('Invalid tender transition or snapshot'); }
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length ||
      !keys.every(key => Object.prototype.hasOwnProperty.call(value, key))) { return invalid(); }
  return value as Record<string, unknown>;
}

/** Structural mirror of the backend only; no quote, cash or provider authority is created. */
export function decodeSplitTender(value: unknown): SplitTender {
  const source = record(value, ['currency', 'totalMinor', 'attempts']);
  const currency = currencyUnit(source.currency), total = minorAmount(source.totalMinor);
  if (total === 0n || !Array.isArray(source.attempts) || source.attempts.length > 20) { return invalid(); }
  const ids = new Set<string>(), evidenceIds = new Set<string>();
  let confirmed = 0n;
  const attempts = source.attempts.map((raw, index): TenderAttempt => {
    const row = record(raw, ['id', 'method', 'requestedMinor', 'outcome', 'evidenceId']);
    const id = canonicalUuid(row.id), amount = minorAmount(row.requestedMinor);
    if (ids.has(id) || (row.method !== 'CASH' && row.method !== 'CARD') || amount === 0n ||
        amount > total - confirmed || !['IN_FLIGHT', 'UNKNOWN', 'CONFIRMED', 'DECLINED'].includes(row.outcome as string)) {
      return invalid();
    }
    ids.add(id);
    const unresolved = row.outcome === 'IN_FLIGHT' || row.outcome === 'UNKNOWN';
    if (unresolved && (index !== (source.attempts as unknown[]).length - 1 || row.evidenceId !== null)) {
      return invalid();
    }
    let evidenceId: string | null = null;
    if (!unresolved) {
      evidenceId = canonicalUuid(row.evidenceId);
      if (evidenceIds.has(evidenceId)) { return invalid(); }
      evidenceIds.add(evidenceId);
    }
    if (row.outcome === 'CONFIRMED') { confirmed += amount; }
    return Object.freeze({id, method: row.method, requestedMinor: minorDecimal(amount),
      outcome: row.outcome as TenderOutcome, evidenceId});
  });
  return Object.freeze({currency, totalMinor: minorDecimal(total), attempts: Object.freeze(attempts)});
}

export function openSplitTender(unit: CurrencyUnit, totalMinor: string): SplitTender {
  return decodeSplitTender({currency: unit, totalMinor, attempts: []});
}

export function tenderSummary(state: SplitTender): Readonly<{
  confirmedMinor: string; remainingMinor: string; hasOutstanding: boolean;
  reconciliationRequired: boolean; fullyFunded: boolean;
}> {
  const current = decodeSplitTender(state);
  const confirmed = current.attempts.reduce((sum, attempt) =>
    sum + (attempt.outcome === 'CONFIRMED' ? minorAmount(attempt.requestedMinor) : 0n), 0n);
  const remaining = minorAmount(current.totalMinor) - confirmed;
  const hasOutstanding = current.attempts.some(attempt => attempt.outcome === 'IN_FLIGHT' || attempt.outcome === 'UNKNOWN');
  return Object.freeze({confirmedMinor: minorDecimal(confirmed), remainingMinor: minorDecimal(remaining),
    hasOutstanding, reconciliationRequired: current.attempts.some(attempt => attempt.outcome === 'UNKNOWN'),
    fullyFunded: remaining === 0n && !hasOutstanding});
}

export function startTender(state: SplitTender, id: string, method: TenderMethod,
    unit: CurrencyUnit, amountMinor: string): SplitTender {
  const current = decodeSplitTender(state), summary = tenderSummary(current);
  if (!sameCurrency(current.currency, unit) || summary.hasOutstanding) { return invalid(); }
  return decodeSplitTender({...current, attempts: [...current.attempts,
    {id, method, requestedMinor: amountMinor, outcome: 'IN_FLIGHT', evidenceId: null}]});
}

function outstanding(state: SplitTender, id: string): TenderAttempt {
  canonicalUuid(id);
  const attempt = state.attempts[state.attempts.length - 1];
  if (!attempt || attempt.id !== id || (attempt.outcome !== 'IN_FLIGHT' && attempt.outcome !== 'UNKNOWN')) {
    return invalid();
  }
  return attempt;
}

export function uncertainTender(state: SplitTender, id: string): SplitTender {
  const current = decodeSplitTender(state), attempt = outstanding(current, id);
  if (attempt.outcome !== 'IN_FLIGHT') { return invalid(); }
  return decodeSplitTender({...current, attempts: [...current.attempts.slice(0, -1), {...attempt, outcome: 'UNKNOWN'}]});
}

/** Requires externally verified exact amount/currency. An evidence UUID alone is not proof. */
export function verifyTender(state: SplitTender, id: string, outcome: 'CONFIRMED' | 'DECLINED',
    unit: CurrencyUnit, observedMinor: string, evidenceId: string): SplitTender {
  const current = decodeSplitTender(state), attempt = outstanding(current, id);
  if ((outcome !== 'CONFIRMED' && outcome !== 'DECLINED') || !sameCurrency(current.currency, unit) ||
      minorAmount(observedMinor) !== (outcome === 'CONFIRMED' ? minorAmount(attempt.requestedMinor) : 0n)) {
    return invalid();
  }
  return decodeSplitTender({...current, attempts: [...current.attempts.slice(0, -1), {...attempt, outcome, evidenceId}]});
}
