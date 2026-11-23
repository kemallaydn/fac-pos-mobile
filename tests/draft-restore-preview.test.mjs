import test from 'node:test';
import assert from 'node:assert/strict';
import {buildUnpricedDraftRestorePreview} from '../src/features/catalog/draftRestorePreview.ts';

const a={barcode:'8690000000001',stockCode:'SKU-A',description:'Elma',quantity:2};
const b={barcode:'8690000000002',stockCode:'SKU-B',description:'Süt',quantity:3};
const c={barcode:'8690000000003',stockCode:'SKU-C',description:'Çay',quantity:4};

test('draft preview describes added, removed and quantity changes without touching local rows',()=>{
  const original=[a,b];
  const incoming=[{...a,quantity:5},c];
  const before=JSON.stringify({original,incoming});
  const preview=buildUnpricedDraftRestorePreview(original,incoming);
  assert.deepEqual({
    added:preview.added,removed:preview.removed,
    quantityChanged:preview.quantityChanged,identityChanged:preview.identityChanged,
    unchanged:preview.unchanged,
  },{added:1,removed:1,quantityChanged:1,identityChanged:0,unchanged:0});
  assert.deepEqual(preview.changes.map(x=>x.kind),
    ['QUANTITY_CHANGED','ADDED','REMOVED']);
  assert.equal(preview.changes[0].oldQuantity,2);
  assert.equal(preview.changes[0].newQuantity,5);
  assert.equal(preview.changes[2].newQuantity,0);
  assert.equal(JSON.stringify({original,incoming}),before);
  assert.doesNotMatch(JSON.stringify(preview),/price|payment|tax|cardPan/i);
});

test('barcode identity conflict is explicit even when quantity matches',()=>{
  const v=buildUnpricedDraftRestorePreview([a],[{
    ...a,stockCode:'SKU-OTHER',description:'Başka ürün',
  }]);
  assert.equal(v.identityChanged,1);
  assert.equal(v.quantityChanged,0);
  assert.equal(v.changes[0].oldStockCode,'SKU-A');
  assert.equal(v.changes[0].newStockCode,'SKU-OTHER');
  assert.match(v.changes[0].description,/Başka ürün/);
});

test('identical snapshots and empty snapshots produce an honest no-change preview',()=>{
  const p=buildUnpricedDraftRestorePreview([a,b],[{...a},{...b}]);
  assert.deepEqual(p.changes,[]);
  assert.equal(p.unchanged,2);
  assert.equal(p.currentLineCount,2);
  assert.equal(p.restoredLineCount,2);
  assert.deepEqual(buildUnpricedDraftRestorePreview([],[]).changes,[]);
});

test('malformed, duplicate, oversize or non-integer lines must fail closed',()=>{
  for (const bad of [
    [...Array.from({length:81},(_,i)=>({...a,barcode:String(i).padStart(13,'0')}))],
    [a,a],
    [{...a,quantity:0}],
    [{...a,quantity:1.5}],
    [{...a,quantity:1000}],
    [{...a,barcode:'../secret'}],
    [{...a,description:' '}],
  ]) {
    assert.throws(()=>buildUnpricedDraftRestorePreview([a],bad),/INVALID_DRAFT_PREVIEW/);
    assert.throws(()=>buildUnpricedDraftRestorePreview(bad,[a]),/INVALID_DRAFT_PREVIEW/);
  }
});
