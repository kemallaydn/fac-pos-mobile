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
    press('retail-demo-preview');
    expect(JSON.stringify(renderer.toJSON())).toContain('Mali değeri yok');
    expect(JSON.stringify(renderer.toJSON())).toContain('5,20 TL');
    act(()=>staleCash('0'));
    expect(JSON.stringify(renderer.toJSON())).toContain('5,20 TL');
    press('retail-demo-reset');expect(renderer.root.findAllByProps({testID:'retail-demo-outcome'})).toHaveLength(0);
    press('retail-demo-add-DEMO-BREAD');change('retail-demo-cash','20');
    press('retail-demo-hold');expect(JSON.stringify(renderer.toJSON())).toContain('Yeniden tahsilat yok');
    expect(action('retail-demo-preview')).toBeUndefined();
    press('retail-demo-close');expect(renderer.root.findAllByProps({testID:'retail-demo'})).toHaveLength(0);
  }finally{act(()=>renderer.unmount());}
});
