import test from 'node:test';
import assert from 'node:assert/strict';
import {decidePriceLookup, isPriceLookupBarcode} from
  '../src/features/price-lookup/priceLookupModel.ts';

const code = '0869000000001';

test('exact identity is found but retains no monetary or provider data', () => {
  const decision = decidePriceLookup({
    status: 'FOUND',
    item: {
      barcode: code, stockCode: 'SKU-1', description: 'Ürün',
      unitPrice: 120000, tax: 2000, quantity: 99,
    },
  }, code);
  assert.equal(decision.kind, 'FOUND');
  assert.deepEqual(decision.item, {
    barcode: code, stockCode: 'SKU-1', description: 'Ürün',
  });
  assert.ok(Object.isFrozen(decision.item));
  assert.ok(!JSON.stringify(decision).includes('120000'));
  assert.match(decision.message, /doğrulanmadı/);
});

test('unknown, missing, mismatched, incomplete or untrusted responses fail closed', () => {
  const bad = [
    [{status: 'NOT_FOUND', item: null}, 'NOT_FOUND'],
    [{status: 'UNKNOWN', item: null}, 'UNKNOWN'],
    [{status: 'FOUND', item: null}, 'UNKNOWN'],
    [{status: 'FOUND', item: {barcode: 'other', stockCode: 'SKU', description: 'X'}},
      'MISMATCH'],
    [{status: 'FOUND', item: {barcode: code, stockCode: '', description: 'X'}},
      'MISMATCH'],
    [{status: 'FOUND', item: {barcode: code, stockCode: 'SKU', description: '  '}},
      'MISMATCH'],
  ];
  for (const [response, expected] of bad) {
    const decision = decidePriceLookup(response, code);
    assert.equal(decision.kind, expected);
    assert.equal(decision.item, null);
  }
});

test('barcode validation preserves leading zero/case, rejects unsafe input', () => {
  assert.ok(isPriceLookupBarcode(code));
  assert.ok(isPriceLookupBarcode('abc_1-2.Z'));
  for (const invalid of ['', ' ', 'x'.repeat(65), '../ADMIN', '123\\n', '１２３']) {
    assert.equal(isPriceLookupBarcode(invalid), false);
  }
  assert.equal(decidePriceLookup({status: 'FOUND', item: {
    barcode: code, stockCode: 'S', description: 'X',
  }}, '../danger').kind, 'UNKNOWN');
});
