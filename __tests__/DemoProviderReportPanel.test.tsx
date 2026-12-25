import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoProviderReportPanel,{exampleProviderReport} from '../src/features/retail-demo/DemoProviderReportPanel';
import {getPosPalette} from '../src/design-system/posTheme';
test('example provider reports distinguish unknown from empty; label sample totals',()=>{
 expect(exampleProviderReport('BANK_DEVICE','EMPTY').rows).toEqual({count:0,minor:0});
 expect(exampleProviderReport('BANK_DEVICE','UNAVAILABLE').rows).toBeNull();
 expect(exampleProviderReport('TRANSIT','EXAMPLE').rows).toEqual({count:2,minor:2200});
});
test('explicit sample report selection, kind switch clears previous snapshot; no provider action',()=>{
 let renderer!:ReactTestRenderer.ReactTestRenderer;
 act(()=>{renderer=ReactTestRenderer.create(<DemoProviderReportPanel palette={getPosPalette('dark')}/>);});
 const find=(id:string)=>renderer.root.findAllByProps({testID:'demo-provider-report-'+id});
 const press=(id:string)=>act(()=>find(id).find(n=>typeof n.props.onPress==='function')!.props.onPress());
 try{
  press('open');expect(find('result')).toHaveLength(0);press('example');
  expect(JSON.stringify(renderer.toJSON())).toContain('42,50 TL');
  press('TRANSIT');expect(find('result')).toHaveLength(0);press('unknown');
  expect(JSON.stringify(renderer.toJSON())).toContain('sıfır varsayılmadı');
  press('empty');expect(JSON.stringify(renderer.toJSON())).toContain('0,00 TL');press('close');
  expect(find('result')).toHaveLength(0);
 }finally{act(()=>renderer.unmount());}
});
