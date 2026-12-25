import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoBenefitPanel from '../src/features/retail-demo/DemoBenefitPanel';
import {demoBenefitAdapter,previewDemoBenefit} from '../src/features/retail-demo/demoBenefitModel';
import {getPosPalette} from '../src/design-system/posTheme';

test('adapter accepts only exact synthetic method code and bounded units',()=>{
 const gift=demoBenefitAdapter.lookup('GIFT','DEMO-GIFT-001');
 expect(gift?.availableUnits).toBe(100);
 expect(demoBenefitAdapter.lookup('GIFT','DEMO-POINTS-001')).toBeNull();
 expect(demoBenefitAdapter.lookup('GIFT','4111111111111111')).toBeNull();
 expect(previewDemoBenefit(gift,0,'EXAMPLE_OK')).toBeNull();
 expect(previewDemoBenefit(gift,101,'EXAMPLE_OK')).toBeNull();
 expect(previewDemoBenefit(gift,50,null)).toBeNull();
 expect(previewDemoBenefit(gift,100,'EXAMPLE_UNKNOWN')).toEqual({kind:'GIFT',units:100,scenario:'EXAMPLE_UNKNOWN'});
});

test('explicit local lookup, method change clears, unknown preview never spends units',()=>{
 let renderer!:ReactTestRenderer.ReactTestRenderer;
 const element=(locked=false)=><DemoBenefitPanel palette={getPosPalette('light')} locked={locked}/>;
 act(()=>{renderer=ReactTestRenderer.create(element());});
 const find=(id:string)=>renderer.root.findAllByProps({testID:'demo-benefit-'+id});
 const action=(id:string)=>find(id).find(n=>typeof n.props.onPress==='function');
 const press=(id:string)=>act(()=>action(id)!.props.onPress());
 const change=(id:string,value:string)=>act(()=>find(id).find(n=>typeof n.props.onChangeText==='function')!.props.onChangeText(value));
 try{
  press('open');change('code','DEMO-GIFT-001');press('lookup');
  change('units','101');press('ok');expect(action('review')).toBeUndefined();
  change('units','50');press('unknown');press('review');
  expect(find('review-result')[0].props.children).toContain('Örnek belirsiz sonuç · Yeniden istek yok');
  press('kind-POINTS');expect(find('review-result')).toHaveLength(0);expect(find('units')).toHaveLength(0);
  change('code','DEMO-POINTS-001');press('lookup');change('units','250');press('declined');press('review');
  expect(find('review-result')[0].props.children).toContain('Örnek ret');
  act(()=>renderer.update(element(true)));expect(find('panel')).toHaveLength(0);expect(action('open')).toBeUndefined();
 }finally{act(()=>renderer.unmount());}
});
