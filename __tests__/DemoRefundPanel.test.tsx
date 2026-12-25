import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoRefundPanel,{DEMO_REFUND_REASONS,previewDemoRefund} from '../src/features/retail-demo/DemoRefundPanel';
import {getPosPalette} from '../src/design-system/posTheme';
test('only positive exact bounded demo amount and reason are admitted',()=>{
  expect(previewDemoRefund(1500,'5,25',DEMO_REFUND_REASONS[0])).toMatchObject({amount:525,remaining:975,kind:'PARTIAL'});
  expect(previewDemoRefund(1500,'15',DEMO_REFUND_REASONS[1])).toMatchObject({amount:1500,remaining:0,kind:'FULL'});
  for(const raw of ['0','-1','15.01','1.005',''])expect(previewDemoRefund(1500,raw,DEMO_REFUND_REASONS[0])).toBeNull();
  expect(previewDemoRefund(1500,'1','')).toBeNull();
});
test('example review invalidates after amount change and closes without sending',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<DemoRefundPanel palette={getPosPalette('light')} total={1500}/>);});
  const action=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function');
  const press=(id:string)=>act(()=>action(id)!.props.onPress());
  const amount=()=>renderer.root.findAllByProps({testID:'demo-refund-amount'}).find(n=>typeof n.props.onChangeText==='function')!;
  try{
    press('demo-refund-open');expect(action('demo-refund-review')).toBeUndefined();
    press('demo-refund-full');press('demo-refund-reason-0');press('demo-refund-review');
    expect(JSON.stringify(renderer.toJSON())).toContain('İade gönderilmedi');
    act(()=>amount().props.onChangeText('15.01'));expect(action('demo-refund-review')).toBeUndefined();
    expect(renderer.root.findAllByProps({testID:'demo-refund-review-result'})).toHaveLength(0);
    act(()=>amount().props.onChangeText('5'));press('demo-refund-review');expect(JSON.stringify(renderer.toJSON())).toContain('10,00 TL');
    press('demo-refund-cancel');press('demo-refund-open');expect(amount().props.value).toBe('');
  }finally{act(()=>renderer.unmount());}
});
