import test from 'node:test';
import assert from 'node:assert/strict';
import {
  basketHistoryReducer, initialBasketHistory,
} from '../src/features/catalog/basketHistoryModel.ts';

const item = {
  barcode: '8690000000012', stockCode: 'SKU-12', description: 'Çikolata',
};
const extra = {
  barcode: '8690000000013', stockCode: 'SKU-13', description: 'İçecek',
};
const run = (state, action) => basketHistoryReducer(state, action);

test('single-step undo restores the exact previous quantity after a fast scan', () => {
  const one = run(initialBasketHistory, {type: 'add', item});
  const two = run(one, {type: 'add', item});
  assert.deepEqual(two.lines, [{...item, quantity: 2}]);
  assert.deepEqual(two.previous, [{...item, quantity: 1}]);
  const undone = run(two, {type: 'undo'});
  assert.deepEqual(undone.lines, [{...item, quantity: 1}]);
  assert.equal(undone.previous, null);
  assert.equal(run(undone, {type: 'undo'}), undone);
  assert.deepEqual(one.lines, [{...item, quantity: 1}]);
});

test('undo also restores a removed product and exact quantity edits', () => {
  const start = run(initialBasketHistory, {type: 'add', item});
  const edited = run(start, {type: 'quantity', barcode: item.barcode, quantity: 48});
  assert.deepEqual(run(edited, {type: 'undo'}).lines, start.lines);
  const removed = run(start, {type: 'quantity', barcode: item.barcode, quantity: 0});
  assert.deepEqual(removed.lines, []);
  assert.deepEqual(run(removed, {type: 'undo'}).lines, start.lines);
  assert.equal(run(start, {type: 'quantity', barcode: item.barcode, quantity: 1}), start);
});

test('new scan replaces the one undo slot and cannot rewind older edits', () => {
  const one = run(initialBasketHistory, {type: 'add', item});
  const two = run(one, {type: 'add', item});
  const three = run(two, {type: 'add', item: extra});
  assert.deepEqual(run(three, {type: 'undo'}).lines, two.lines);
  assert.deepEqual(two.lines, [{...item, quantity: 2}]);
});

test('intentional clear and scope reset permanently revoke previous basket history', () => {
  const one = run(initialBasketHistory, {type: 'add', item});
  for (const type of ['clear', 'reset']) {
    const cleared = run(one, {type});
    assert.deepEqual(cleared, {lines: [], previous: null});
    assert.deepEqual(run(cleared, {type: 'undo'}).lines, []);
  }
});

test('server restoration resets undo and discards unexpected financial data', () => {
  const local = run(initialBasketHistory, {type: 'add', item});
  const restored = run(local, {
    type: 'restore',
    lines: [{...extra, quantity: 9, price: 0, taxRate: 18, cardData: 'redacted'}],
  });
  assert.deepEqual(restored, {
    lines: [{...extra, quantity: 9}], previous: null,
  });
  assert.deepEqual(run(restored, {type: 'undo'}).lines, restored.lines);
  assert.doesNotMatch(JSON.stringify(restored), /price|taxRate|cardData/);
});

test('invalid quantity and exceeding basket limit never create false undo history', () => {
  const one = run(initialBasketHistory, {type: 'add', item});
  assert.throws(() => run(one, {
    type: 'quantity', barcode: item.barcode, quantity: 1000,
  }), /INVALID_QUANTITY/);
  const full = run(one, {
    type: 'quantity', barcode: item.barcode, quantity: 999,
  });
  assert.throws(() => run(full, {type: 'add', item}), /MAX_QUANTITY/);
  assert.deepEqual(run(full, {type: 'undo'}).lines, one.lines);
});

test('verified multi-scan batch is one atomic basket change with one undo',()=>{
  const initial=run(initialBasketHistory,{type:'add',item});
  const batch=run(initial,{type:'batch-add',items:[item,extra,item]});
  assert.deepEqual(batch.lines,[{...item,quantity:3},{...extra,quantity:1}]);
  assert.deepEqual(batch.previous,[{...item,quantity:1}]);
  assert.deepEqual(run(batch,{type:'undo'}).lines,initial.lines);
  assert.deepEqual(initial.lines,[{...item,quantity:1}]);
});

test('batch validation failure never changes basket or creates false undo history',()=>{
  const full=run(initialBasketHistory,{type:'add',item});
  const nearLimit=run(full,{type:'quantity',barcode:item.barcode,quantity:999});
  assert.throws(()=>run(nearLimit,{type:'batch-add',items:[extra,item]}),
    /MAX_QUANTITY/);
  assert.throws(()=>run(full,{type:'batch-add',items:[]}),/INVALID_BARCODE_BATCH/);
  assert.deepEqual(nearLimit.lines,[{...item,quantity:999}]);
  assert.deepEqual(run(nearLimit,{type:'undo'}).lines,full.lines);
});

test('batch insert strips financial fields and cannot leak credentials into local undo',()=>{
  const batch=run(initialBasketHistory,{type:'batch-add',items:[
    {...item,price:100,cardPan:'secret'}, {...extra,tax:18},
  ]});
  assert.deepEqual(batch.lines,[{...item,quantity:1},{...extra,quantity:1}]);
  assert.doesNotMatch(JSON.stringify(batch),/price|cardPan|secret|tax/i);
});
