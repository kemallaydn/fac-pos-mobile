import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoPartySelector,{lookupDemoParty} from '../src/features/retail-demo/DemoPartySelector';
import {getPosPalette} from '../src/design-system/posTheme';
test('customer lookup exact sample-only phone/card and seller name/code',()=>{
  expect(lookupDemoParty('customer','DEMO-CARD-001').map(p=>p.id)).toEqual(['DEMO-C1']);
  expect(lookupDemoParty('customer','0000000002').map(p=>p.id)).toEqual(['DEMO-C2']);
  expect(lookupDemoParty('customer','000')).toEqual([]);
  expect(lookupDemoParty('customer','5555555555')).toEqual([]);
  expect(lookupDemoParty('seller','örnek satıcı').length).toBe(2);
  expect(lookupDemoParty('seller','DEMO-S2').map(p=>p.id)).toEqual(['DEMO-S2']);
});
test('explicit local search, change clears results, choose and cancel preserve identity',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const element=(locked=false)=><DemoPartySelector palette={getPosPalette('light')} kind="seller" id="row" locked={locked}/>;
  act(()=>{renderer=ReactTestRenderer.create(element());});
  const find=(id:string)=>renderer.root.findAllByProps({testID:'demo-party-row-'+id});
  const action=(id:string)=>find(id).find(n=>typeof n.props.onPress==='function');
  const press=(id:string)=>act(()=>action(id)!.props.onPress());
  const type=(value:string)=>act(()=>find('query').find(n=>typeof n.props.onChangeText==='function')!.props.onChangeText(value));
  try{
    press('open');type('DEMO-S1');expect(action('choose-DEMO-S1')).toBeUndefined();
    press('search');expect(action('choose-DEMO-S1')).toBeDefined();
    const obsolete=action('choose-DEMO-S1')!.props.onPress;
    type('DEMO-S2');expect(action('choose-DEMO-S1')).toBeUndefined();act(()=>obsolete());
    expect(JSON.stringify(renderer.toJSON())).not.toContain('Örnek satıcı: Örnek satıcı A');
    press('search');press('choose-DEMO-S2');expect(JSON.stringify(renderer.toJSON())).toContain('Örnek satıcı B');
    press('open');type('DEMO-S1');press('search');press('cancel');expect(JSON.stringify(renderer.toJSON())).toContain('Örnek satıcı B');
    act(()=>renderer.update(element(true)));expect(action('open')).toBeUndefined();expect(action('clear')).toBeUndefined();
  }finally{act(()=>renderer.unmount());}
});
