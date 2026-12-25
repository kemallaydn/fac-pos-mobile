import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoFiscalRecipientPanel,{demoRecipientRules,EXAMPLE_RECIPIENT_RULE} from '../src/features/retail-demo/DemoFiscalRecipientPanel';
import {getPosPalette} from '../src/design-system/posTheme';
test('explicit synthetic threshold below/equal/above and type-specific id',()=>{
 const r=EXAMPLE_RECIPIENT_RULE;
 expect(demoRecipientRules(r,12344,'INDIVIDUAL','','')).toEqual({required:false,nameValid:true,idValid:true});
 expect(demoRecipientRules(r,12345,'INDIVIDUAL','','')).toEqual({required:true,nameValid:false,idValid:false});
 expect(demoRecipientRules(r,12346,'COMPANY','Örnek Şirket','DEMO-COMPANY-001')).toEqual({required:true,nameValid:true,idValid:true});
 expect(demoRecipientRules(r,12346,'COMPANY','Örnek Şirket','1234567890')?.idValid).toBe(false);
 expect(demoRecipientRules({...r,version:'real'},12345,'INDIVIDUAL','','')).toBeNull();
});
test('example recipient switches kind, retires preview and print preference, no issue or print',()=>{
 let renderer!:ReactTestRenderer.ReactTestRenderer;
 act(()=>{renderer=ReactTestRenderer.create(<DemoFiscalRecipientPanel palette={getPosPalette('dark')} total={12345} rule={EXAMPLE_RECIPIENT_RULE}/>);});
 const find=(id:string)=>renderer.root.findAllByProps({testID:'demo-fiscal-'+id});
 const press=(id:string)=>act(()=>find(id).find(n=>typeof n.props.onPress==='function')!.props.onPress());
 try{
  press('open');press('review');expect(find('name-error').length).toBeGreaterThan(0);
  press('fixture');press('print-pref');press('review');expect(find('review-result').length).toBeGreaterThan(0);
  press('company');expect(find('review-result')).toHaveLength(0);expect(find('id').find(n=>typeof n.props.onChangeText==='function')!.props.value).toBe('');
  press('fixture');press('review');expect(JSON.stringify(renderer.toJSON())).toContain('Yazıcıya gönderilmedi');
  press('cancel');press('open');expect(find('name').find(n=>typeof n.props.onChangeText==='function')!.props.value).toBe('');
 }finally{act(()=>renderer.unmount());}
});
