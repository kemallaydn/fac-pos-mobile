import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoCollectionsPanel,{previewDemoCashOperation} from '../src/features/retail-demo/DemoCollectionsPanel';
import {getPosPalette} from '../src/design-system/posTheme';
test('sample cash operation exact positive bounded amount and explicit reason',()=>{
 expect(previewDemoCashOperation('ADVANCE','10,25','Örnek operasyon',1025)).toEqual({kind:'ADVANCE',amount:1025,reason:'Örnek operasyon',movementOccurred:false});
 for(const raw of ['0','-1','10,26','1,001'])expect(previewDemoCashOperation('WITHDRAWAL',raw,'Örnek operasyon',1025)).toBeNull();
 expect(previewDemoCashOperation('ADVANCE','1','',1025)).toBeNull();
});
test('example bill/advance/withdraw navigation stays separate and does not make cash movement',()=>{
 let renderer!:ReactTestRenderer.ReactTestRenderer;
 act(()=>{renderer=ReactTestRenderer.create(<DemoCollectionsPanel palette={getPosPalette('light')} locked={false}/>);});
 const find=(id:string)=>renderer.root.findAllByProps({testID:'demo-collect-'+id});
 const action=(id:string)=>find(id).find(n=>typeof n.props.onPress==='function');
 const press=(id:string)=>act(()=>action(id)!.props.onPress());
 const change=(v:string)=>act(()=>find('amount').find(n=>typeof n.props.onChangeText==='function')!.props.onChangeText(v));
 try{
  press('open');press('bill');expect(action('provider')).toBeUndefined();press('timeout');
  expect(find('status')[0].props.children).toContain('Yeni işlem veya iptal gönderilmez');
  press('bill-cancel');press('advance');change('1000,01');press('reason-0');expect(action('review')).toBeUndefined();
  change('10');press('review');expect(JSON.stringify(renderer.toJSON())).toContain('Para hareketi oluşturulmadı');
  press('back');press('withdraw');expect(find('amount').find(n=>typeof n.props.onChangeText==='function')!.props.value).toBe('');
  expect(action('review')).toBeUndefined();press('close');expect(find('panel')).toHaveLength(0);
 }finally{act(()=>renderer.unmount());}
});
