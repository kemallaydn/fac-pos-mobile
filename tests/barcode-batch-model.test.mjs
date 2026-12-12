import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_BARCODE_BATCH_SCANS, parseBarcodeBatch, planVerifiedBarcodeBatch,
} from '../src/features/catalog/barcodeBatchModel.ts';

const a={barcode:'8690000000012',stockCode:'SKU-12',description:'Çikolata'};
const b={barcode:'8690000000013',stockCode:'SKU-13',description:'Süt'};

test('text accepts bounded barcode lines, including repeated scans for quantity',()=>{
  assert.deepEqual(parseBarcodeBatch(' 8690000000012\r\n8690000000013\n8690000000012 '),
    [a.barcode,b.barcode,a.barcode]);
  assert.equal(parseBarcodeBatch(Array(12).fill(a.barcode).join('\n')).length,
    MAX_BARCODE_BATCH_SCANS);
});

test('text fails closed on empty, invalid, oversized and ambiguous input',()=>{
  for(const input of ['', '   ', '../token', a.barcode+'\n', 
    a.barcode+'\n\n'+b.barcode, a.barcode+'\n'+b.barcode+';payment',
    Array(13).fill(a.barcode).join('\n'), 'a'.repeat(821)]) {
    if(input===a.barcode+'\n') continue; // trailing scanner newline is harmless
    assert.throws(()=>parseBarcodeBatch(input),/INVALID_BARCODE_BATCH/);
  }
  assert.deepEqual(parseBarcodeBatch(a.barcode+'\n'),[a.barcode]);
});

test('one confirmed batch is all-or-nothing and increments existing products',()=>{
  const initial=[{...a,quantity:4}];
  const next=planVerifiedBarcodeBatch(initial,[a.barcode,b.barcode,a.barcode],[a,b,a]);
  assert.deepEqual(next.lines,[{...a,quantity:6},{...b,quantity:1}]);
  assert.deepEqual({scans:next.scans,addedProducts:next.addedProducts,
    changedProducts:next.changedProducts},
    {scans:3,addedProducts:1,changedProducts:1});
  assert.equal(initial[0].quantity,4);
});

test('identity mismatch, unknown lookup result or changed product fail entire batch',()=>{
  const initial=[{...a,quantity:2}];
  assert.throws(()=>planVerifiedBarcodeBatch(initial,[a.barcode,b.barcode],[a,a]),
    /UNVERIFIED_BARCODE_BATCH/);
  assert.throws(()=>planVerifiedBarcodeBatch(initial,[a.barcode,b.barcode],[a,null]),
    /UNVERIFIED_BARCODE_BATCH/);
  assert.throws(()=>planVerifiedBarcodeBatch(initial,[a.barcode],[{
    ...a,stockCode:'FORGED',
  }]),/PRODUCT_IDENTITY_CHANGED/);
  assert.deepEqual(initial,[{...a,quantity:2}]);
});

test('max quantity, max unique products, duplicate and invalid count prevent any commit',()=>{
  const initial=[{...a,quantity:999}];
  assert.throws(()=>planVerifiedBarcodeBatch(initial,[a.barcode],[a]),/MAX_QUANTITY/);
  assert.throws(()=>planVerifiedBarcodeBatch([],Array(13).fill(a.barcode),
    Array(13).fill(a)),/INVALID_BARCODE_BATCH/);
  assert.throws(()=>planVerifiedBarcodeBatch([],[],[]),/INVALID_BARCODE_BATCH/);
  const full=Array.from({length:80},(_,i)=>({
    ...a,barcode:String(i).padStart(13,'0'),quantity:1,
  }));
  assert.throws(()=>planVerifiedBarcodeBatch(full,[b.barcode],[b]),/CATALOG_DRAFT_FULL/);
});

test('verified batch strips unexpected financial fields from new items and basket',()=>{
  const result=planVerifiedBarcodeBatch([
    {...a,quantity:1,price:500,cardPan:'secret'},
  ],[b.barcode],[{...b,price:0,taxRate:18,cardPan:'secret'}]);
  assert.deepEqual(result.lines,[{...a,quantity:1},{...b,quantity:1}]);
  assert.doesNotMatch(JSON.stringify(result),/price|taxRate|cardPan|secret/i);
});

test('preview lists only affected products in scan order, preserving aliases and stripping extra fields',()=>{
  const zero={barcode:'00012',stockCode:'SKU-12',description:'Çikolata'};
  const other={...zero,barcode:'12'};
  const basket=[{...b,quantity:9},{...other,quantity:4,price:123}];
  const plan=planVerifiedBarcodeBatch(basket,['00012','12','00012','12'],
    [{...zero,unitPrice:77},other,zero,other]);
  assert.deepEqual(plan.changes,[
    {...zero,before:0,added:2,quantity:2},
    {...other,before:4,added:2,quantity:6},
  ]);
  assert.equal(plan.scans,4);
  assert.equal(plan.addedProducts,1);
  assert.equal(plan.changedProducts,1);
  assert.equal(basket[1].quantity,4);
});

test('twelve repeated scans show one exact change through the quantity limit',()=>{
  const barcodes=Array(12).fill(a.barcode);
  const items=Array(12).fill(a);
  const plan=planVerifiedBarcodeBatch([{...a,quantity:987}],barcodes,items);
  assert.deepEqual(plan.changes,[{...a,before:987,added:12,quantity:999}]);
  assert.throws(()=>planVerifiedBarcodeBatch([{...a,quantity:988}],barcodes,items),
    /MAX_QUANTITY/);
});
