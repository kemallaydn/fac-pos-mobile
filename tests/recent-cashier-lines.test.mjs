import test from 'node:test';
import assert from 'node:assert/strict';
import {recentCashierLines} from '../src/features/cashier/recentCashierLines.ts';

const item = (barcode, quantity) => ({
  barcode, stockCode: 'SKU-' + barcode,
  description: 'Ürün ' + barcode, quantity,
});

test('projects the last four catalog identities without changing the draft', () => {
  const original = Array.from({length: 6}, (_, i) =>
    item('00000' + (i + 1), i + 1));
  const sourceSnapshot = structuredClone(original);
  const preview = recentCashierLines(original, true);
  assert.deepEqual(preview.map(x => x.barcode),
    ['000006', '000005', '000004', '000003']);
  assert.equal(preview[0].quantity, 6);
  assert.equal(preview[0].description, 'Ürün 000006');
  assert.deepEqual(original, sourceSnapshot);
  assert.ok(Object.isFrozen(preview));
  assert.ok(Object.isFrozen(preview[0]));
  assert.equal(preview[0].stockCode, undefined);
});

test('signed-out and unsigned scope do not disclose products', () => {
  const lines = [item('000123', 2)];
  assert.deepEqual(recentCashierLines(lines, false), []);
  assert.deepEqual(recentCashierLines([], true), []);
});

test('projection hides invalid identities and quantities instead of inventing rows', () => {
  const lines = [
    item('000001', 1),
    item('bad/barcode', 1),
    item('000003', 0),
    {...item('000004', 1), description: '  '},
    item('000005', 2),
  ];
  assert.deepEqual(recentCashierLines(lines, true).map(x => x.barcode),
    ['000005']);
  assert.equal(lines.length, 5);
});

test('keeps exact barcode text and does not normalize supplier identity', () => {
  const result = recentCashierLines([item('ABC', 1), item('abc', 2)], true);
  assert.deepEqual(result.map(x => x.barcode), ['abc', 'ABC']);
  assert.equal(result[0].quantity, 2);
});
