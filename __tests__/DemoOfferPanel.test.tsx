import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DemoOfferPanel from '../src/features/retail-demo/DemoOfferPanel';
import {getPosPalette} from '../src/design-system/posTheme';
test('example basket and tender offers are explicit, unavailable and revision-scoped',()=>{
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const element=(revision:string,hasBasket=true,hasCard=false,locked=false)=><DemoOfferPanel palette={getPosPalette('light')} revision={revision} hasBasket={hasBasket} hasCard={hasCard} locked={locked}/>;
  act(()=>{renderer=ReactTestRenderer.create(element('empty',false));});
  const action=(id:string)=>renderer.root.findAllByProps({testID:'demo-offer-'+id}).find(n=>typeof n.props.onPress==='function');
  const press=(id:string)=>act(()=>action(id)!.props.onPress());
  try{
    expect(action('basket-a')).toBeUndefined();act(()=>renderer.update(element('basket')));
    expect(action('expired')).toBeUndefined();expect(action('excluded')).toBeUndefined();expect(action('card-a')).toBeUndefined();
    press('basket-a');press('basket-b');
    expect(renderer.root.findAllByProps({testID:'demo-offer-basket-selected'})[0].props.children).toContain('Örnek sepet kampanyası B');
    const obsolete=action('basket-a')!.props.onPress;
    act(()=>renderer.update(element('card',true,true)));act(()=>obsolete());
    expect(renderer.root.findAllByProps({testID:'demo-offer-basket-selected'})[0].props.children).toContain('Seçilmedi');press('card-a');
    expect(renderer.root.findAllByProps({testID:'demo-offer-payment-selected'})[0].props.children).toContain('Örnek kart kampanyası');
    act(()=>renderer.update(element('changed',true,false)));expect(action('card-a')).toBeUndefined();
    act(()=>renderer.update(element('hold',true,true,true)));expect(action('basket-a')).toBeUndefined();expect(action('card-a')).toBeUndefined();
  }finally{act(()=>renderer.unmount());}
});
