import {allocateDemoTender,DEMO_PRODUCTS,makeDemoQuote,parseDemoInteger,parseDemoMinor} from '../src/features/retail-demo/retailDemoModel';
test('weighted grams and counted units use exact bounded demo minor units',()=>{
  const quote=makeDemoQuote([{product:DEMO_PRODUCTS[0],quantity:2},{product:DEMO_PRODUCTS[1],quantity:1250}],1000,2000)!;
  expect(quote).toMatchObject({net:9000,discount:900,tax:1620,total:9720});
  expect(quote.items[1]).toMatchObject({quantity:1250,unit:'GRAM',net:6000});
  expect(makeDemoQuote([{product:DEMO_PRODUCTS[1],quantity:100000}],0,null)).toBeNull();
  expect(makeDemoQuote([{product:DEMO_PRODUCTS[0],quantity:1.5}],0,null)).toBeNull();
});
test('invalid inputs, duplicate lines and unsupported identity never price',()=>{
  const row={product:DEMO_PRODUCTS[0],quantity:1};
  expect(makeDemoQuote([row,row],0,null)).toBeNull();
  expect(makeDemoQuote([row],10001,null)).toBeNull();
  expect(makeDemoQuote([{...row,product:{...row.product,id:'real'}}],0,null)).toBeNull();
  expect(parseDemoInteger('1.5',999)).toBeNull();
  expect(parseDemoMinor('1,005')).toBeNull();
  expect(parseDemoMinor('1,05')).toBe(105);
});
test('split tender cash change, over-card and underfunded rejected',()=>{
  expect(allocateDemoTender(9720,5000,5000)).toEqual({card:5000,cashApplied:4720,cashReceived:5000,change:280});
  expect(allocateDemoTender(9720,0,9719)).toBeNull();
  expect(allocateDemoTender(9720,9721,0)).toBeNull();
  expect(allocateDemoTender(9720,9720,100)).toBeNull();
  expect(allocateDemoTender(9720,9720,0)?.change).toBe(0);
});
