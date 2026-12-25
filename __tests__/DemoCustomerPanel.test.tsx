import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoCustomerPanel from '../src/features/retail-demo/DemoCustomerPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {EXAMPLE_DEMO_CUSTOMER,validateDemoCustomer,selectDemoProvince} from '../src/features/retail-demo/demoCustomerModel';
test('example-only validated fields and dependent district',()=>{
  expect(validateDemoCustomer(EXAMPLE_DEMO_CUSTOMER)).toEqual({});
  expect(validateDemoCustomer({...EXAMPLE_DEMO_CUSTOMER,email:'a@example.com',identity:'12345678901'})).toMatchObject({email:expect.any(String),identity:expect.any(String)});
  expect(selectDemoProvince(EXAMPLE_DEMO_CUSTOMER,'B').district).toBe('');
  expect(validateDemoCustomer({...EXAMPLE_DEMO_CUSTOMER,province:'B'})).toHaveProperty('district');
});
test('form field errors, example preview, dependent district reset and cancellation',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<DemoCustomerPanel palette={getPosPalette('dark')}/>);});
  const press=(id:string)=>act(()=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!.props.onPress());
  const find=(id:string)=>renderer.root.findAllByProps({testID:id});
  try{
    press('demo-customer-open');press('demo-customer-preview');expect(find('demo-customer-error-name').length).toBeGreaterThan(0);
    press('demo-customer-fixture');press('demo-customer-preview');expect(find('demo-customer-verified').length).toBeGreaterThan(0);
    press('demo-customer-province-B');press('demo-customer-preview');expect(find('demo-customer-error-district').length).toBeGreaterThan(0);
    expect(find('demo-customer-verified')).toHaveLength(0);
    press('demo-customer-district-B1');press('demo-customer-preview');expect(find('demo-customer-verified').length).toBeGreaterThan(0);
    press('demo-customer-cancel');press('demo-customer-open');expect(find('demo-customer-name').find(n=>typeof n.props.onChangeText==='function')!.props.value).toBe('');
  }finally{act(()=>renderer.unmount());}
});
