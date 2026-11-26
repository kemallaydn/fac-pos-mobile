/** Structural mirror of backend SaleLifecycle, never provider or payment authority. */
export type SaleOutcome = 'NOT_STARTED' | 'IN_FLIGHT' | 'UNKNOWN' | 'CONFIRMED' | 'REJECTED';
export type SaleLifecycle = Readonly<{
  payment: SaleOutcome;
  recording: SaleOutcome;
  receipt: SaleOutcome;
  sync: SaleOutcome;
}>;
export type SalePhase = 'AWAITING_PAYMENT' | 'PAYMENT_IN_PROGRESS' | 'PAYMENT_DECLINED' |
  'AWAITING_RECORDING' | 'RECORDING_IN_PROGRESS' | 'AWAITING_RECEIPT' | 'RECEIPT_IN_PROGRESS' |
  'AWAITING_SYNC' | 'SYNC_IN_PROGRESS' | 'RECONCILIATION_REQUIRED' | 'COMPLETE';

const stages = ['payment', 'recording', 'receipt', 'sync'] as const;
const outcomes: readonly SaleOutcome[] = ['NOT_STARTED', 'IN_FLIGHT', 'UNKNOWN', 'CONFIRMED', 'REJECTED'];
const events = {
  START_PAYMENT: ['payment', 'IN_FLIGHT'], PAYMENT_UNKNOWN: ['payment', 'UNKNOWN'],
  VERIFIED_FULL_PAYMENT: ['payment', 'CONFIRMED'], VERIFIED_PAYMENT_DECLINED: ['payment', 'REJECTED'],
  START_RECORDING: ['recording', 'IN_FLIGHT'], RECORDING_UNKNOWN: ['recording', 'UNKNOWN'],
  VERIFIED_RECORDED: ['recording', 'CONFIRMED'], VERIFIED_RECORDING_REJECTED: ['recording', 'REJECTED'],
  START_RECEIPT: ['receipt', 'IN_FLIGHT'], RECEIPT_UNKNOWN: ['receipt', 'UNKNOWN'],
  VERIFIED_RECEIPT_ISSUED: ['receipt', 'CONFIRMED'], VERIFIED_RECEIPT_REJECTED: ['receipt', 'REJECTED'],
  START_SYNC: ['sync', 'IN_FLIGHT'], SYNC_UNKNOWN: ['sync', 'UNKNOWN'],
  VERIFIED_SYNCED: ['sync', 'CONFIRMED'], VERIFIED_SYNC_REJECTED: ['sync', 'REJECTED'],
} as const;
export type SaleEvent = keyof typeof events;
export const saleEvents: readonly SaleEvent[] = Object.freeze(Object.keys(events) as SaleEvent[]);

function invalid(): never { throw new Error('Invalid sale lifecycle transition or snapshot'); }

/** Validates reachable structure only. A decoded CONFIRMED value is not trusted evidence. */
export function decodeSaleLifecycle(value: unknown): SaleLifecycle {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== stages.length ||
      !stages.every(key => Object.prototype.hasOwnProperty.call(value, key))) { return invalid(); }
  const source = value as Record<string, unknown>;
  let previousConfirmed = true;
  for (const key of stages) {
    if (!outcomes.includes(source[key] as SaleOutcome) ||
        (!previousConfirmed && source[key] !== 'NOT_STARTED')) { return invalid(); }
    previousConfirmed = source[key] === 'CONFIRMED';
  }
  return Object.freeze({payment: source.payment as SaleOutcome, recording: source.recording as SaleOutcome,
    receipt: source.receipt as SaleOutcome, sync: source.sync as SaleOutcome});
}

export function initialSaleLifecycle(): SaleLifecycle {
  return decodeSaleLifecycle({payment: 'NOT_STARTED', recording: 'NOT_STARTED',
    receipt: 'NOT_STARTED', sync: 'NOT_STARTED'});
}

/** A VERIFIED event is vocabulary for a future trusted boundary; it is not proof. */
export function advanceSaleLifecycle(state: SaleLifecycle, event: SaleEvent): SaleLifecycle {
  const current = decodeSaleLifecycle(state);
  if (!Object.prototype.hasOwnProperty.call(events, event)) { return invalid(); }
  const [stage, next] = events[event];
  const before = current[stage];
  const ordinal = stages.indexOf(stage);
  if (next === 'IN_FLIGHT') {
    if (before !== 'NOT_STARTED' || (ordinal > 0 && current[stages[ordinal - 1]] !== 'CONFIRMED')) {
      return invalid();
    }
  } else if (next === 'UNKNOWN') {
    if (before !== 'IN_FLIGHT') { return invalid(); }
  } else if (before !== 'IN_FLIGHT' && before !== 'UNKNOWN') { return invalid(); }
  return decodeSaleLifecycle({...current, [stage]: next});
}

export function salePhase(state: SaleLifecycle): SalePhase {
  const current = decodeSaleLifecycle(state);
  if (stages.some(key => current[key] === 'UNKNOWN') ||
      stages.slice(1).some(key => current[key] === 'REJECTED')) { return 'RECONCILIATION_REQUIRED'; }
  if (current.payment === 'REJECTED') { return 'PAYMENT_DECLINED'; }
  const awaiting: readonly SalePhase[] = ['AWAITING_PAYMENT', 'AWAITING_RECORDING', 'AWAITING_RECEIPT', 'AWAITING_SYNC'];
  const inProgress: readonly SalePhase[] = ['PAYMENT_IN_PROGRESS', 'RECORDING_IN_PROGRESS', 'RECEIPT_IN_PROGRESS', 'SYNC_IN_PROGRESS'];
  for (let i = 0; i < stages.length; i++) {
    if (current[stages[i]] === 'NOT_STARTED') { return awaiting[i]; }
    if (current[stages[i]] === 'IN_FLIGHT') { return inProgress[i]; }
  }
  return 'COMPLETE';
}
