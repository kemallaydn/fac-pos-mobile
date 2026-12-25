import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCatalogItem, canAddCatalogItem, changeCatalogQuantity, catalogDraftItemCount,
  searchCatalogDraft, sortCatalogDraft,
} from '../src/features/catalog/catalogDraftModel.ts';

const item = {barcode: '8690000000001', stockCode: 'SKU-1', description: 'Örnek ürün'};

test('confirmed product identity creates and increments a bounded non-monetary draft', () => {
  const original = [];
  const one = addCatalogItem(original, item);
  assert.equal(original.length, 0);
  assert.deepEqual(one, [{...item, quantity: 1}]);
  const two = addCatalogItem(one, item);
  assert.equal(one[0].quantity, 1);
  assert.equal(two[0].quantity, 2);
  assert.equal(catalogDraftItemCount(two), 2);
  assert.deepEqual(Object.keys(two[0]).sort(),
    ['barcode', 'description', 'quantity', 'stockCode']);
});

test('price or payment fields smuggled through item input are never persisted', () => {
  const lines = addCatalogItem([], {...item, price: 0, cardPan: 'secret', tax: 18});
  assert.deepEqual(lines[0], {...item, quantity: 1});
  assert.doesNotMatch(JSON.stringify(lines), /price|tax|cardPan|secret/);
});

test('quantity controls can update, remove and reject invalid or unknown lines', () => {
  const original = addCatalogItem([], item);
  const updated = changeCatalogQuantity(original, item.barcode, 12);
  assert.equal(updated[0].quantity, 12);
  assert.equal(original[0].quantity, 1);
  assert.deepEqual(changeCatalogQuantity(updated, item.barcode, 0), []);
  for (const q of [-1, 1000, 0.5, NaN, Infinity]) {
    assert.throws(() => changeCatalogQuantity(original, item.barcode, q),
      /INVALID_QUANTITY/);
  }
  assert.throws(() => changeCatalogQuantity(original, 'not-present', 1),
    /ITEM_NOT_IN_DRAFT/);
});

test('changing product identity under an existing barcode is rejected', () => {
  const lines = addCatalogItem([], item);
  assert.throws(() => addCatalogItem(lines, {...item, stockCode: 'OTHER'}),
    /PRODUCT_IDENTITY_CHANGED/);
  assert.throws(() => addCatalogItem([], {...item, barcode: '\\bad'}),
    /INVALID_CATALOG_ITEM/);
});

test('draft allows at most 80 unique products and 999 units per product', () => {
  let lines = [];
  for (let i = 0; i < 80; i++) {
    lines = addCatalogItem(lines, {...item, barcode: String(i).padStart(13, '0')});
  }
  assert.throws(() => addCatalogItem(lines, {...item, barcode: 'extra'}),
    /CATALOG_DRAFT_FULL/);
  const atMax = changeCatalogQuantity(addCatalogItem([], item), item.barcode, 999);
  assert.throws(() => addCatalogItem(atMax, item), /MAX_QUANTITY/);
});

test('rapid scan preflight agrees with actual item limits and identity check', () => {
  const one = addCatalogItem([], item);
  assert.equal(canAddCatalogItem([], item), true);
  assert.equal(canAddCatalogItem(one, item), true);
  assert.equal(canAddCatalogItem(one, {...item, stockCode: 'OTHER'}), false);
  assert.equal(canAddCatalogItem(one, {...item, description: 'Other label'}), false);
  assert.equal(canAddCatalogItem(one, {...item, barcode: '/bad'}), false);
  assert.equal(canAddCatalogItem(changeCatalogQuantity(one, item.barcode, 999), item), false);
  let maxLines = [];
  for (let i = 0; i < 80; i++) {
    maxLines = addCatalogItem(maxLines, {...item, barcode: String(i).padStart(13, '0')});
  }
  assert.equal(canAddCatalogItem(maxLines, {...item, barcode: 'new'}), false);
});

test('basket search matches Turkish description, stock code and exact barcode text', () => {
  const rows = [
    {...item, description: 'Işık', barcode: '0869000000001', stockCode: 'I-01', quantity: 2},
    {...item, description: 'İçecek', barcode: '0869000000002', stockCode: 'WATER-2', quantity: 3},
    {...item, description: 'Çikolata', barcode: '0869000000003', stockCode: 'C-03', quantity: 1},
  ];
  assert.deepEqual(searchCatalogDraft(rows, 'ıŞı'), [rows[0]]);
  assert.deepEqual(searchCatalogDraft(rows, 'içe'), [rows[1]]);
  assert.deepEqual(searchCatalogDraft(rows, 'water'), [rows[1]]);
  assert.deepEqual(searchCatalogDraft(rows, '0000003'), [rows[2]]);
  assert.deepEqual(searchCatalogDraft(rows, 'YOK'), []);
  assert.deepEqual(searchCatalogDraft(rows, '   '), rows);
  assert.notStrictEqual(searchCatalogDraft(rows, ''), rows);
  assert.equal(catalogDraftItemCount(rows), 6);
  assert.equal(rows.length, 3);
});

test('basket sorting is deterministic, locale-aware and never mutates saved draft order', () => {
  const rows = [
    {...item, barcode: '0869000000002', description: 'İçecek', quantity: 2},
    {...item, barcode: '0869000000001', description: 'Çikolata', quantity: 8},
    {...item, barcode: '0869000000003', description: 'Işık', quantity: 8},
  ];
  const snapshot = JSON.stringify(rows);
  assert.deepEqual(sortCatalogDraft(rows, 'entered').map(x => x.barcode),
    ['0869000000002', '0869000000001', '0869000000003']);
  assert.deepEqual(sortCatalogDraft(rows, 'name').map(x => x.description),
    ['Çikolata', 'Işık', 'İçecek']);
  assert.deepEqual(sortCatalogDraft(rows, 'quantity').map(x => x.barcode),
    ['0869000000001', '0869000000003', '0869000000002']);
  assert.deepEqual(sortCatalogDraft(searchCatalogDraft(rows, '086900000000'), 'name')
    .map(x => x.description), ['Çikolata', 'Işık', 'İçecek']);
  assert.equal(JSON.stringify(rows), snapshot);
  assert.notStrictEqual(sortCatalogDraft(rows, 'entered'), rows);
  assert.equal(catalogDraftItemCount(rows), 18);
});


test('basket search uses Turkish names and locale-invariant identity codes without changing rows', () => {
  const rows = [
    {...item, description:'Işık', stockCode:'I-01', barcode:'00I-01', quantity:2},
    {...item, description:'İçecek', stockCode:'SKU-02', barcode:'0I-01', quantity:5},
  ];
  const before = JSON.stringify(rows);
  assert.deepEqual(searchCatalogDraft(rows, 'ışık'), [rows[0]]);
  assert.deepEqual(searchCatalogDraft(rows, 'içecek'), [rows[1]]);
  assert.deepEqual(searchCatalogDraft(rows, 'i-01'), rows);
  assert.deepEqual(searchCatalogDraft(rows, '00i-01'), [rows[0]]);
  assert.equal(JSON.stringify(rows), before);
  assert.equal(catalogDraftItemCount(rows), 7);
});
