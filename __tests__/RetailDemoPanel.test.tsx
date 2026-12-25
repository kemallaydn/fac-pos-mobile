import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import RetailDemoPanel from '../src/features/retail-demo/RetailDemoPanel';
import {getPosPalette} from '../src/design-system/posTheme';

test('development cashier rehearsal supports weighted product, split tender and explicit non-fiscal outcome',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('light')}/>);});
  const action=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function');
  const press=(id:string)=>act(()=>action(id)!.props.onPress());
  const input=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onChangeText==='function')!;
  const change=(id:string,value:string)=>act(()=>input(id).props.onChangeText(value));
  try{
    press('retail-demo-open');change('retail-demo-grams','1250');press('retail-demo-add-DEMO-APPLE');
    change('retail-demo-tax','20');change('retail-demo-discount','10');
    expect(JSON.stringify(renderer.toJSON())).toContain('64,80 TL');
    expect(action('retail-demo-preview')).toBeUndefined();
    change('retail-demo-card','20');change('retail-demo-cash','50');
    const staleCash=input('retail-demo-cash').props.onChangeText;
    press('retail-demo-review');press('retail-demo-preview');
    expect(JSON.stringify(renderer.toJSON())).toContain('Mali değeri yok');
    expect(action('demo-refund-open')).toBeDefined();
    expect(action('demo-fiscal-open')).toBeDefined();
    expect(action('demo-output-open')).toBeDefined();
    expect(JSON.stringify(renderer.toJSON())).toContain('5,20 TL');
    act(()=>staleCash('0'));
    expect(JSON.stringify(renderer.toJSON())).toContain('5,20 TL');
    press('retail-demo-reset');expect(renderer.root.findAllByProps({testID:'retail-demo-outcome'})).toHaveLength(0);
    press('retail-demo-add-DEMO-BREAD');change('retail-demo-cash','20');
    press('retail-demo-review');press('retail-demo-hold');expect(JSON.stringify(renderer.toJSON())).toContain('Yeniden tahsilat yok');
    expect(action('demo-refund-open')).toBeUndefined();
    expect(action('demo-fiscal-open')).toBeUndefined();
    expect(action('demo-output-open')).toBeUndefined();
    expect(action('retail-demo-preview')).toBeUndefined();
    press('retail-demo-close');expect(renderer.root.findAllByProps({testID:'retail-demo'})).toHaveLength(0);
  }finally{act(()=>renderer.unmount());}
});

test('shared exact keypad accepts decimal card and cash separately; cancel preserves amount',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('dark')}/>);});
  const action=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function');
  const press=(id:string)=>act(()=>action(id)!.props.onPress());
  const input=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onChangeText==='function')!;
  try{
    press('retail-demo-open');press('retail-demo-add-DEMO-BREAD');
    press('retail-demo-card-pad');press('amount-key-CLEAR');press('amount-key-5');press('amount-key-decimal');press('amount-key-2');press('amount-key-5');
    expect(action('retail-demo-preview')).toBeUndefined();
    press('amount-entry-accept');expect(input('retail-demo-card').props.value).toBe('5.25');
    press('retail-demo-card-pad');press('amount-key-CLEAR');press('amount-key-1');press('amount-entry-cancel');
    expect(input('retail-demo-card').props.value).toBe('5.25');
    press('retail-demo-cash-pad');press('amount-key-CLEAR');press('amount-key-1');press('amount-key-0');press('amount-entry-accept');
    expect(input('retail-demo-cash').props.value).toBe('10.00');
    expect(action('retail-demo-preview')).toBeUndefined();press('retail-demo-review');
    expect(action('retail-demo-preview')).toBeDefined();
    press('retail-demo-clear-card');expect(input('retail-demo-card').props.value).toBe('0');
  }finally{act(()=>renderer.unmount());}
});

test('new retail rehearsal clears the independent synthetic customer form',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('light')}/>);});
  const press=(id:string)=>act(()=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!.props.onPress());
  try{
    press('retail-demo-open');press('demo-customer-open');press('demo-customer-fixture');press('demo-customer-preview');
    expect(renderer.root.findAllByProps({testID:'demo-customer-verified'}).length).toBeGreaterThan(0);
    press('retail-demo-reset');expect(renderer.root.findAllByProps({testID:'demo-customer-form'})).toHaveLength(0);
    press('demo-customer-open');expect(renderer.root.findAllByProps({testID:'demo-customer-name'}).find(n=>typeof n.props.onChangeText==='function')!.props.value).toBe('');
  }finally{act(()=>renderer.unmount());}
});

test('example campaign selection does not alter synthetic quote or start payment',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('light')}/>);});
  const press=(id:string)=>act(()=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!.props.onPress());
  const quote=()=>renderer.root.findAllByProps({testID:'retail-demo-quote'})[0];
  try{
    press('retail-demo-open');press('retail-demo-add-DEMO-BREAD');
    const before=quote().findAll(n=>typeof n.props.children==='string').map(n=>n.props.children);
    press('demo-offer-basket-a');
    const after=quote().findAll(n=>typeof n.props.children==='string').map(n=>n.props.children);
    expect(after).toEqual(before);expect(renderer.root.findAllByProps({testID:'retail-demo-outcome'})).toHaveLength(0);
  }finally{act(()=>renderer.unmount());}
});

test('sample tender requires explicit current review; changing card retires and zero never completes',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('light')}/>);});
  const action=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function');
  const press=(id:string)=>act(()=>action(id)!.props.onPress());
  const change=(id:string,value:string)=>act(()=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onChangeText==='function')!.props.onChangeText(value));
  try{
    press('retail-demo-open');press('retail-demo-add-DEMO-BREAD');change('retail-demo-cash','20');
    expect(action('retail-demo-preview')).toBeUndefined();press('retail-demo-review');
    const oldPreview=action('retail-demo-preview')!.props.onPress;
    change('retail-demo-card','5');expect(action('retail-demo-preview')).toBeUndefined();act(()=>oldPreview());
    expect(renderer.root.findAllByProps({testID:'retail-demo-outcome'})).toHaveLength(0);
    press('retail-demo-review');const canceledPreview=action('retail-demo-preview')!.props.onPress;press('retail-demo-review-cancel');act(()=>canceledPreview());
    expect(renderer.root.findAllByProps({testID:'retail-demo-outcome'})).toHaveLength(0);expect(action('retail-demo-review')).toBeDefined();expect(action('retail-demo-preview')).toBeUndefined();
    change('retail-demo-discount','100');expect(renderer.root.findAllByProps({testID:'retail-demo-zero-blocked'}).length).toBeGreaterThan(0);
    expect(action('retail-demo-review')).toBeUndefined();expect(action('retail-demo-preview')).toBeUndefined();
  }finally{act(()=>renderer.unmount());}
});

test('sample alternate method lookup cannot change example quote or enable tender',()=>{
 let renderer!:ReactTestRenderer.ReactTestRenderer;
 act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('light')}/>);});
 const action=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function');
 const press=(id:string)=>act(()=>action(id)!.props.onPress());
 const change=(id:string,value:string)=>act(()=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onChangeText==='function')!.props.onChangeText(value));
 const quote=()=>renderer.root.findAllByProps({testID:'retail-demo-quote'})[0].findAll(n=>typeof n.props.children==='string').map(n=>n.props.children);
 try{
  press('retail-demo-open');press('retail-demo-add-DEMO-BREAD');const before=quote();
  press('demo-benefit-open');change('demo-benefit-code','DEMO-GIFT-001');press('demo-benefit-lookup');
  change('demo-benefit-units','80');press('demo-benefit-ok');press('demo-benefit-review');
  expect(quote()).toEqual(before);expect(action('retail-demo-review')).toBeUndefined();
  expect(renderer.root.findAllByProps({testID:'retail-demo-outcome'})).toHaveLength(0);
 }finally{act(()=>renderer.unmount());}
});

test('release mode never mounts the development-only rehearsal surface',()=>{
 const runtime=globalThis as unknown as {__DEV__:boolean};
 const previous=runtime.__DEV__;
 let renderer:ReactTestRenderer.ReactTestRenderer|undefined;
 try{
  runtime.__DEV__=false;
  act(()=>{renderer=ReactTestRenderer.create(<RetailDemoPanel palette={getPosPalette('light')}/>);});
  expect(renderer!.toJSON()).toBeNull();
 }finally{
  if(renderer)act(()=>renderer!.unmount());
  runtime.__DEV__=previous;
 }
});
