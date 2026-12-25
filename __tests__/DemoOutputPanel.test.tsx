import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoOutputPanel,{exampleOutputStatus} from '../src/features/retail-demo/DemoOutputPanel';
import {getPosPalette} from '../src/design-system/posTheme';

test('report only supports example print, no actual delivery or retry authority',()=>{
 expect(exampleOutputStatus('REPORT','QR','READY')).toBeNull();
 expect(exampleOutputStatus('REPORT','PRINT','FAILED')).toEqual({type:'REPORT',channel:'PRINT',outcome:'FAILED',deliveryOccurred:false,mayRetry:false});
 expect(exampleOutputStatus('RECEIPT','EMAIL','UNKNOWN')?.mayRetry).toBe(false);
});
test('explicit example output choice preserves original outcome and no actual output',()=>{
 let renderer!:ReactTestRenderer.ReactTestRenderer;
 act(()=>{renderer=ReactTestRenderer.create(<DemoOutputPanel palette={getPosPalette('light')}/>);});
 const find=(id:string)=>renderer.root.findAllByProps({testID:'demo-output-'+id});
 const action=(id:string)=>find(id).find(n=>typeof n.props.onPress==='function');
 const press=(id:string)=>act(()=>action(id)!.props.onPress());
 try{
  press('open');expect(action('ready')).toBeUndefined();press('channel-QR');press('unknown');
  expect(JSON.stringify(renderer.toJSON())).toContain('Tekrar gönderim yok');
  press('report');expect(find('result')).toHaveLength(0);expect(action('channel-QR')).toBeUndefined();
  press('channel-PRINT');press('failed');expect(JSON.stringify(renderer.toJSON())).toContain('Belge/satış sonucu değiştirilmedi');
  press('ready');expect(JSON.stringify(renderer.toJSON())).toContain('Gönderilmedi veya basılmadı');
  press('close');press('open');expect(find('result')).toHaveLength(0);
 }finally{act(()=>renderer.unmount());}
});
