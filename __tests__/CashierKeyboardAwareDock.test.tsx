import React from 'react';
import {Keyboard, View} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CashierKeyboardAwareDock,{defaultCompactCashierDock} from '../src/features/cashier/CashierKeyboardAwareDock';
import {getPosPalette} from '../src/design-system/posTheme';

const privateLine = {
  barcode: '8690000000012',
  stockCode: 'SKU-12',
  description: 'Private test product',
  quantity: 3,
};

test('Android keyboard show hides only pinned dock and hide restores same scoped counts', () => {
  const listeners = new Map<string, () => void>();
  const remove = new Map<string, jest.Mock>();
  const addListener = jest.spyOn(Keyboard, 'addListener')
    .mockImplementation((event, callback) => {
      const clear = jest.fn();
      remove.set(event, clear);
      listeners.set(event, () => callback({} as Parameters<typeof callback>[0]));
      return {remove: clear} as ReturnType<typeof Keyboard.addListener>;
    });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    act(() => {
      renderer = ReactTestRenderer.create(
        <View testID="keyboard-host">
          <CashierKeyboardAwareDock
            palette={getPosPalette('dark')}
            lines={[privateLine]}
            scoped={true}
          />
        </View>,
      );
    });
    expect(addListener).toHaveBeenCalledTimes(2);
    expect(listeners.has('keyboardDidShow')).toBe(true);
    expect(listeners.has('keyboardDidHide')).toBe(true);
    const json = () => JSON.stringify(renderer.toJSON());
    expect(json()).toContain('cashier-handheld-dock');
    expect(renderer.root.findByProps({testID: 'cashier-quantity-count'})
      .props.children).toEqual(['Toplam adet: ', 3]);

    act(() => listeners.get('keyboardDidShow')!());
    expect(json()).not.toContain('cashier-handheld-dock');
    expect(json()).not.toContain('cashier-amount-unavailable');
    expect(json()).not.toContain('cashier-payment-disabled');

    act(() => listeners.get('keyboardDidShow')!());
    expect(json()).not.toContain('cashier-handheld-dock');

    act(() => listeners.get('keyboardDidHide')!());
    expect(json()).toContain('cashier-handheld-dock');
    expect(renderer.root.findByProps({testID: 'cashier-quantity-count'})
      .props.children).toEqual(['Toplam adet: ', 3]);
    const button = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
      .find(x => x.props.accessibilityRole === 'button');
    expect(button?.props.disabled).toBe(true);
    expect(button?.props.onPress).toBeUndefined();
  } finally {
    if (renderer) act(() => renderer.unmount());
    addListener.mockRestore();
  }
  expect(remove.get('keyboardDidShow')).toHaveBeenCalledTimes(1);
  expect(remove.get('keyboardDidHide')).toHaveBeenCalledTimes(1);
});

test('unverified store never exposes stale identity/quantity even after keyboard reopens', () => {
  const callbacks = new Map<string, () => void>();
  const listener = jest.spyOn(Keyboard, 'addListener')
    .mockImplementation((event, callback) => {
      callbacks.set(event, () => callback({} as Parameters<typeof callback>[0]));
      return {remove: jest.fn()} as ReturnType<typeof Keyboard.addListener>;
    });
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    act(() => {
      renderer = ReactTestRenderer.create(
        <View>
          <CashierKeyboardAwareDock
            palette={getPosPalette('light')}
            lines={[privateLine]}
            scoped={false}
          />
        </View>,
      );
    });
    act(() => callbacks.get('keyboardDidShow')!());
    act(() => callbacks.get('keyboardDidHide')!());
    const json = JSON.stringify(renderer.toJSON());
    expect(json).not.toContain('Private test product');
    expect(json).not.toContain('SKU-12');
    expect(json).not.toContain('8690000000012');
    expect(renderer.root.findByProps({testID: 'cashier-quantity-count'})
      .props.children).toEqual(['Toplam adet: ', 0]);
    const pay = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
      .find(x => x.props.accessibilityRole === 'button');
    expect(pay?.props.disabled).toBe(true);
    expect(pay?.props.onPress).toBeUndefined();
  } finally {
    if (renderer) act(() => renderer.unmount());
    listener.mockRestore();
  }
});


test('large text defaults compact, explicit expansion persists through keyboard and count changes',()=>{
  expect(defaultCompactCashierDock(1.59)).toBe(false);expect(defaultCompactCashierDock(1.6)).toBe(true);
  expect(defaultCompactCashierDock(2)).toBe(true);expect(defaultCompactCashierDock(NaN)).toBe(false);
  const listeners=new Map<string,()=>void>();
  const listen=jest.spyOn(Keyboard,'addListener').mockImplementation((name,cb)=>{listeners.set(name,()=>cb({} as Parameters<typeof cb>[0]));return {remove:jest.fn()};});
  const visible=jest.spyOn(Keyboard,'isVisible').mockReturnValue(false);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const props={palette:getPosPalette('dark'),scoped:true,lines:[privateLine]};
  const screen=(quantity:number,fontScale:number)=><CashierKeyboardAwareDock {...props} lines={[{...privateLine,quantity}]} fontScale={fontScale}/>;
  try{
    act(()=>{renderer=ReactTestRenderer.create(screen(3,2));});
    const toggle=()=>renderer.root.findAllByProps({testID:'cashier-dock-toggle'}).find(n=>typeof n.props.onPress==='function')!;
    const amount=()=>renderer.root.findByProps({testID:'cashier-amount-unavailable'});
    expect(toggle().props.accessibilityState.expanded).toBe(false);
    expect(amount().props.children).toContain('Ödeme kapalı');
    expect(renderer.root.findAllByProps({testID:'cashier-payment-disabled'})).toHaveLength(0);
    expect(renderer.root.findByProps({testID:'cashier-quantity-count'}).props.children).toEqual(['Toplam adet: ',3]);
    act(()=>toggle().props.onPress());expect(toggle().props.accessibilityState.expanded).toBe(true);
    const payment=()=>renderer.root.findAllByProps({testID:'cashier-payment-disabled'}).find(n=>n.props.accessibilityRole==='button')!;
    expect(payment().props.disabled).toBe(true);expect(payment().props.onPress).toBeUndefined();
    act(()=>listeners.get('keyboardDidShow')!());expect(renderer.root.findAllByProps({testID:'cashier-handheld-dock'})).toHaveLength(0);
    act(()=>listeners.get('keyboardDidHide')!());expect(toggle().props.accessibilityState.expanded).toBe(true);
    act(()=>renderer.update(screen(7,2)));expect(toggle().props.accessibilityState.expanded).toBe(true);
    expect(renderer.root.findByProps({testID:'cashier-quantity-count'}).props.children).toEqual(['Toplam adet: ',7]);
    act(()=>toggle().props.onPress());expect(toggle().props.accessibilityState.expanded).toBe(false);
    expect(amount().props.children).toContain('Kullanılamıyor');
    expect(JSON.stringify(renderer.toJSON())).not.toContain('Private test product');
  }finally{if(renderer)act(()=>renderer.unmount());listen.mockRestore();visible.mockRestore();}
});

test('already visible software keyboard suppresses dock on mount until explicit hide event',()=>{
  const listeners=new Map<string,()=>void>();
  const listen=jest.spyOn(Keyboard,'addListener').mockImplementation((name,cb)=>{listeners.set(name,()=>cb({} as Parameters<typeof cb>[0]));return {remove:jest.fn()};});
  const visible=jest.spyOn(Keyboard,'isVisible').mockReturnValue(true);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  try{
    act(()=>{renderer=ReactTestRenderer.create(<CashierKeyboardAwareDock palette={getPosPalette('light')} lines={[privateLine]} scoped={true}/>);});
    expect(renderer.root.findAllByProps({testID:'cashier-handheld-dock'})).toHaveLength(0);
    act(()=>listeners.get('keyboardDidHide')!());
    expect(renderer.root.findAllByProps({testID:'cashier-handheld-dock'}).length).toBeGreaterThan(0);
  }finally{if(renderer)act(()=>renderer.unmount());listen.mockRestore();visible.mockRestore();}
});
