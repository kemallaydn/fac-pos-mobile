import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {advanceSaleLifecycle, decodeSaleLifecycle, initialSaleLifecycle, saleEvents, salePhase}
  from '../src/domain/sales/saleLifecycle.ts';
import {currencyUnit, minorAmount, minorDecimal} from '../src/domain/sales/exactMoney.ts';
import {decodeSplitTender, openSplitTender, startTender, tenderSummary, uncertainTender, verifyTender}
  from '../src/domain/sales/splitTender.ts';

const fixture = JSON.parse(readFileSync(new URL('../contracts/backend/sale-lifecycle-v1.json', import.meta.url), 'utf8'));
const key = state => ['payment','recording','receipt','sync'].map(name => state[name]).join('/');
const uid = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const TRY = Object.freeze({code: 'TRY', minorDigits: 2});

test('lifecycle matches the executed backend for every reachable state/event pair', () => {
  const actualSource = readFileSync(new URL('../contracts/backend/SaleLifecycle.java', import.meta.url));
  assert.equal(createHash('sha256').update(actualSource).digest('hex'), fixture.backend.sourceSha256);
  assert.ok(fixture.states.length >= 17);
  const discovered = new Set([key(initialSaleLifecycle())]);
  for (const row of fixture.states) {
    const state = decodeSaleLifecycle(row.state);
    assert.equal(salePhase(state), row.phase);
    assert.equal(Object.isFrozen(state), true);
    assert.deepEqual([...saleEvents].sort(), Object.keys(row.transitions).sort());
    for (const [event, expected] of Object.entries(row.transitions)) {
      if (expected === null) { assert.throws(() => advanceSaleLifecycle(state, event)); }
      else {
        const result = advanceSaleLifecycle(state, event);
        assert.equal(key(result), expected, `${row.key} + ${event}`);
        discovered.add(key(result));
        assert.notEqual(result, state);
      }
    }
    assert.deepEqual(state, row.state);
  }
  assert.deepEqual([...discovered].sort(), fixture.states.map(row => row.key).sort());
});

test('timeout remains unresolved and cannot start another payment or a downstream stage', () => {
  const state = advanceSaleLifecycle(advanceSaleLifecycle(initialSaleLifecycle(), 'START_PAYMENT'), 'PAYMENT_UNKNOWN');
  assert.equal(salePhase(state), 'RECONCILIATION_REQUIRED');
  for (const event of ['START_PAYMENT','START_RECORDING','START_RECEIPT','START_SYNC','PAYMENT_UNKNOWN']) {
    assert.throws(() => advanceSaleLifecycle(state, event));
  }
  const confirmed = advanceSaleLifecycle(state, 'VERIFIED_FULL_PAYMENT');
  assert.equal(salePhase(confirmed), 'AWAITING_RECORDING');
  assert.equal(confirmed.receipt, 'NOT_STARTED');
  assert.throws(() => advanceSaleLifecycle(confirmed, 'VERIFIED_FULL_PAYMENT'));
});

test('malformed or impossible snapshots cannot bypass ordered stages', () => {
  for (const value of [null, [], {}, {...initialSaleLifecycle(), payment: 'FAILED'},
    {...initialSaleLifecycle(), receipt: 'CONFIRMED'}, {...initialSaleLifecycle(), approved: true},
    {payment:'UNKNOWN',recording:'CONFIRMED',receipt:'NOT_STARTED',sync:'NOT_STARTED'}]) {
    assert.throws(() => decodeSaleLifecycle(value));
  }
  assert.throws(() => advanceSaleLifecycle(initialSaleLifecycle(), 'toString'));
});

test('amounts stay exact above Number.MAX_SAFE_INTEGER and reject range/scale ambiguity', () => {
  const maximum = '9223372036854775807';
  assert.equal(minorDecimal(minorAmount(maximum)), maximum);
  assert.equal(minorDecimal(minorAmount('9007199254740993')), '9007199254740993');
  for (const value of ['01','-1','1.00',' 1','+1','1e2','9223372036854775808',1,NaN,null]) {
    assert.throws(() => minorAmount(value));
  }
  for (const unit of [{code:'try',minorDigits:2},{code:'TRY',minorDigits:4},{code:'TRY'},
    {code:'TRY',minorDigits:2,rate:1}]) { assert.throws(() => currencyUnit(unit)); }
});

test('split funding requires exact independent confirmations before reducing remaining amount', () => {
  const initial = openSplitTender(TRY, '9007199254740993');
  const card = startTender(initial, uid(1), 'CARD', TRY, '9007199254740000');
  assert.equal(tenderSummary(card).remainingMinor, initial.totalMinor);
  const paid = verifyTender(card, uid(1), 'CONFIRMED', TRY, '9007199254740000', uid(101));
  assert.equal(tenderSummary(paid).remainingMinor, '993');
  const cash = startTender(paid, uid(2), 'CASH', TRY, '993');
  const funded = verifyTender(cash, uid(2), 'CONFIRMED', TRY, '993', uid(102));
  assert.deepEqual(tenderSummary(funded), {confirmedMinor: initial.totalMinor, remainingMinor: '0',
    hasOutstanding: false, reconciliationRequired: false, fullyFunded: true});
  assert.throws(() => startTender(funded, uid(3), 'CARD', TRY, '1'));
  assert.deepEqual(initial.attempts, []);
  assert.equal(Object.isFrozen(funded.attempts[0]), true);
});

test('ambiguous/partial tender does not become decline or permit a cash/card restart', () => {
  const inFlight = startTender(openSplitTender(TRY, '100'), uid(1), 'CARD', TRY, '100');
  for (const amount of ['0','50','101']) {
    assert.throws(() => verifyTender(inFlight, uid(1), 'CONFIRMED', TRY, amount, uid(101)));
  }
  assert.throws(() => verifyTender(inFlight, uid(1), 'DECLINED', TRY, '1', uid(101)));
  const unknown = uncertainTender(inFlight, uid(1));
  for (const method of ['CASH','CARD']) {
    assert.throws(() => startTender(unknown, uid(2), method, TRY, '100'));
  }
  assert.equal(tenderSummary(unknown).reconciliationRequired, true);
  assert.equal(tenderSummary(unknown).remainingMinor, '100');
  assert.throws(() => uncertainTender(unknown, uid(1)));
  const declined = verifyTender(unknown, uid(1), 'DECLINED', TRY, '0', uid(101));
  assert.equal(tenderSummary(declined).hasOutstanding, false);
  assert.equal(declined.attempts.length, 1); // No automatic new attempt.
  assert.throws(() => startTender(declined, uid(1), 'CARD', TRY, '100'));
});

test('currency mismatch, duplicate evidence and wrong attempt cannot alter a tender', () => {
  const inFlight = startTender(openSplitTender(TRY, '100'), uid(1), 'CARD', TRY, '40');
  assert.throws(() => verifyTender(inFlight, uid(1), 'CONFIRMED', {code:'TRY',minorDigits:3}, '40', uid(101)));
  assert.throws(() => verifyTender(inFlight, uid(2), 'CONFIRMED', TRY, '40', uid(101)));
  const paid = verifyTender(inFlight, uid(1), 'CONFIRMED', TRY, '40', uid(101));
  const next = startTender(paid, uid(2), 'CASH', TRY, '60');
  assert.throws(() => verifyTender(next, uid(2), 'CONFIRMED', TRY, '60', uid(101)));
  assert.throws(() => startTender(paid, uid(3), 'CARD', {code:'USD',minorDigits:2}, '60'));
  assert.throws(() => decodeSplitTender({...next, attempts: [...next.attempts, {...next.attempts[1], id:uid(3)}]}));
  assert.throws(() => decodeSplitTender({...paid, attempts: [{...paid.attempts[0], evidenceId:null}]}));
});

test('twenty-attempt bound survives rehydration and verified declines', () => {
  let state = openSplitTender(TRY, '100');
  for (let i=1; i<=20; i++) {
    state = verifyTender(startTender(state, uid(i), 'CARD', TRY, '100'), uid(i), 'DECLINED', TRY, '0', uid(i+100));
    state = decodeSplitTender(JSON.parse(JSON.stringify(state)));
  }
  assert.throws(() => startTender(state, uid(21), 'CARD', TRY, '100'));
  assert.equal(state.attempts.length, 20);
});

test('accessors cannot swap validated lifecycle/currency/tender values and are never invoked', () => {
  let reads = 0;
  const state = {...initialSaleLifecycle(), recording:'CONFIRMED',receipt:'CONFIRMED',sync:'CONFIRMED'};
  Object.defineProperty(state, 'payment', {enumerable:true, get() { reads++; return reads < 3 ? 'CONFIRMED' : 'UNKNOWN'; }});
  assert.throws(() => decodeSaleLifecycle(state));
  const unit = {minorDigits:2};
  Object.defineProperty(unit, 'code', {enumerable:true, get() { reads++; return 'TRY'; }});
  assert.throws(() => currencyUnit(unit));
  const attempt = {id:uid(1),method:'CARD',requestedMinor:'100',evidenceId:uid(101)};
  Object.defineProperty(attempt, 'outcome', {enumerable:true, get() { reads++; return 'CONFIRMED'; }});
  assert.throws(() => decodeSplitTender({currency:TRY,totalMinor:'100',attempts:[attempt]}));
  assert.equal(reads, 0);
});

test('sparse arrays, accessor indices and extra hidden/symbol fields are rejected', () => {
  const base = openSplitTender(TRY, '100');
  assert.throws(() => decodeSplitTender({...base, attempts:Array(1)}));
  const accessor = [];
  let called = false;
  Object.defineProperty(accessor, '0', {get() { called = true; return {}; }, enumerable:true});
  assert.throws(() => decodeSplitTender({...base, attempts:accessor}));
  assert.equal(called, false);
  const extra = [];
  extra.hidden = 'unexpected';
  assert.throws(() => decodeSplitTender({...base, attempts:extra}));
  const state = {...initialSaleLifecycle(), [Symbol('unexpected')]: true};
  assert.throws(() => decodeSaleLifecycle(state));
  const hidden = {...initialSaleLifecycle()};
  Object.defineProperty(hidden, 'unexpected', {value:true});
  assert.throws(() => decodeSaleLifecycle(hidden));
});
