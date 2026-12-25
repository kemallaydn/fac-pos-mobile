import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import QuantityEditor from '../src/features/catalog/QuantityEditor';
import {getPosPalette} from '../src/design-system/posTheme';

const barcode = '0869000000001';

function setup(quantity = 1) {
  const onQuantity = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const view = (n: number) => <QuantityEditor
    palette={getPosPalette('light')} barcode={barcode} description="Ürün"
    quantity={n} onQuantity={onQuantity}
  />;
  act(() => {renderer = ReactTestRenderer.create(view(quantity));});
  function input() {
    return renderer.root.findByProps({testID: 'basket-qty-input-' + barcode});
  }
  function apply() {
    return renderer.root.findAllByProps({testID: 'basket-qty-apply-' + barcode})
      .find(node => typeof node.props.onPress === 'function')!;
  }
  return {renderer, input, apply, onQuantity, update: (n: number) => {
    act(() => {renderer.update(view(n));});
  }};
}

test('cashier can enter 40 directly instead of tapping plus 39 times', () => {
  const v = setup();
  expect(v.input().props.keyboardType).toBe('number-pad');
  expect(v.input().props.maxLength).toBe(4);
  act(() => {v.input().props.onChangeText('40');});
  expect(v.input().props.value).toBe('40');
  act(() => {v.apply().props.onPress();});
  expect(v.onQuantity).toHaveBeenCalledTimes(1);
  expect(v.onQuantity).toHaveBeenCalledWith(40);
  v.update(40);
  expect(v.input().props.value).toBe('40');
  act(() => v.renderer.unmount());
});

test('a committed external plus/minus quantity synchronizes the input', () => {
  const v = setup(2);
  v.update(3);
  expect(v.input().props.value).toBe('3');
  act(() => {v.apply().props.onPress();});
  expect(v.onQuantity).not.toHaveBeenCalled();
  act(() => v.renderer.unmount());
});

test('zero, empty, negative, decimal and oversized values cannot be committed', () => {
  const v = setup(7);
  for (const invalid of ['0', '', '-4', '1.5', '1000', 'ab2']) {
    act(() => {v.input().props.onChangeText(invalid);});
    act(() => {v.apply().props.onPress();});
    expect(v.onQuantity).not.toHaveBeenCalled();
    // An invalid keyboard paste is refused; valid-looking 0/empty shows a warning.
  }
  act(() => {v.input().props.onChangeText('999');});
  act(() => {v.input().props.onSubmitEditing();});
  expect(v.onQuantity).toHaveBeenCalledTimes(1);
  expect(v.onQuantity).toHaveBeenCalledWith(999);
  act(() => v.renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: invalid quantity announces product context while preserving 1..999 bound',
  scheme => {
    const onQuantity = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <QuantityEditor palette={getPosPalette(scheme)} barcode={barcode}
        description="Uzun Ürün Adı" quantity={7} onQuantity={onQuantity} />,
    );});
    const input = () => renderer.root.findByProps({testID: 'basket-qty-input-' + barcode});
    const apply = () => renderer.root.findAllByProps({testID: 'basket-qty-apply-' + barcode})
      .find(node => typeof node.props.onPress === 'function')!;
    const warnings = () => renderer.root.findAllByProps({testID: 'basket-qty-warning-' + barcode});
    try {
      act(() => {input().props.onChangeText('0');});
      // Flush controlled input state before pressing Apply.
      act(() => {apply().props.onPress();});
      // Renderer can expose both the RN Text wrapper and its native host node.
      // Assert the announcement exists, not an implementation-specific node count.
      expect(warnings().length).toBeGreaterThan(0);
      expect(warnings()[0].props.children).toBe('Adet 1 ile 999 arasında olmalı.');
      expect(warnings()[0].props.accessibilityLabel)
        .toBe('Uzun Ürün Adı: Adet 1 ile 999 arasında olmalı.');
      expect(warnings()[0].props.accessibilityLiveRegion).toBe('polite');
      expect(warnings()[0].props.accessibilityRole).toBe('alert');
      expect(onQuantity).not.toHaveBeenCalled();
      act(() => {input().props.onChangeText('12');});
      expect(warnings()).toHaveLength(0);
      act(() => {apply().props.onPress();});
      expect(onQuantity).toHaveBeenCalledTimes(1);
      expect(onQuantity).toHaveBeenCalledWith(12);
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: switching product barcode at the same quantity clears former draft and warning',
  scheme => {
    const other = '0869000000002';
    const last = '0869000000003';
    const onQuantity = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const view = (id: string, description: string) => (
      <QuantityEditor palette={getPosPalette(scheme)} barcode={id}
        description={description} quantity={7} onQuantity={onQuantity}/>
    );
    act(() => {renderer = ReactTestRenderer.create(view(barcode, 'İlk Ürün'));});
    const input = (id: string) => renderer.root.findByProps({
      testID: 'basket-qty-input-' + id,
    });
    const apply = (id: string) => renderer.root.findAllByProps({
      testID: 'basket-qty-apply-' + id,
    }).find(node => node.props.accessibilityRole === 'button')!;
    const warning = (id: string) => renderer.root.findAllByProps({
      testID: 'basket-qty-warning-' + id,
    });
    try {
      act(() => {input(barcode).props.onChangeText('0');});
      act(() => {apply(barcode).props.onPress();});
      expect(warning(barcode).length).toBeGreaterThan(0);
      expect(onQuantity).not.toHaveBeenCalled();

      // Host reuses one mounted editor for a different identity, same count.
      act(() => {renderer.update(view(other, 'İkinci Ürün'));});
      expect(input(other).props.value).toBe('7');
      expect(input(other).props.accessibilityLabel).toBe('İkinci Ürün adet gir');
      expect(warning(other)).toHaveLength(0);
      expect(warning(barcode)).toHaveLength(0);
      act(() => {apply(other).props.onPress();});
      expect(onQuantity).not.toHaveBeenCalled();

      act(() => {input(other).props.onChangeText('45');});
      expect(input(other).props.value).toBe('45');
      act(() => {renderer.update(view(last, 'Üçüncü Ürün'));});
      expect(input(last).props.value).toBe('7');
      expect(warning(last)).toHaveLength(0);
      expect(onQuantity).not.toHaveBeenCalled();
      act(() => {input(last).props.onChangeText('12');});
      act(() => {apply(last).props.onPress();});
      expect(onQuantity).toHaveBeenCalledTimes(1);
      expect(onQuantity).toHaveBeenCalledWith(12);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light','dark'] as const)('%s: touch keypad edits and confirms integer quantity once',scheme=>{
  const onQuantity=jest.fn();
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<QuantityEditor palette={getPosPalette(scheme)}
    barcode={barcode} description="Ürün" quantity={3} onQuantity={onQuantity}/>);});
  const press=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  const tap=(id:string)=>act(()=>press(id)());
  const prefix='basket-qty-keypad-',key='basket-qty-key-'+barcode+'-';
  const value=()=>renderer.root.findByProps({testID:'basket-qty-input-'+barcode}).props.value;
  try {
    tap(prefix+'open-'+barcode);
    expect(value()).toBe('');
    expect(renderer.root.findByProps({testID:'basket-qty-input-'+barcode}).props.editable).toBe(false);
    tap(key+'0');
    tap(prefix+'confirm-'+barcode);
    expect(onQuantity).not.toHaveBeenCalled();
    expect(renderer.root.findAllByProps({testID:'basket-qty-warning-'+barcode}).length).toBeGreaterThan(0);
    tap(key+'CLEAR');
    tap(key+'4');tap(key+'00');tap(key+'9');
    expect(value()).toBe('400');
    tap(key+'BACKSPACE');
    expect(value()).toBe('40');
    const confirm=press(prefix+'confirm-'+barcode);
    act(()=>{confirm();confirm();});
    expect(onQuantity.mock.calls).toEqual([[40]]);
    expect(renderer.root.findAllByProps({testID:prefix+barcode})).toHaveLength(0);
    expect(value()).toBe('40');
  } finally {act(()=>renderer.unmount());}
});

test('cancel restores prior typed draft, retires old keypad and rejects late native Enter',()=>{
  const v=setup(3);
  const press=(id:string)=>v.renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  const prefix='basket-qty-keypad-',key='basket-qty-key-'+barcode+'-';
  try {
    act(()=>v.input().props.onChangeText('12'));
    const oldEnter=v.input().props.onSubmitEditing;
    act(()=>press(prefix+'open-'+barcode)());
    act(()=>press(key+'9')());
    const oldConfirm=press(prefix+'confirm-'+barcode),oldDigit=press(key+'9');
    const oldCancel=press(prefix+'cancel-'+barcode);
    act(()=>{oldEnter();oldCancel();});
    expect(v.input().props.value).toBe('12');
    expect(v.onQuantity).not.toHaveBeenCalled();
    act(()=>press(prefix+'open-'+barcode)());
    act(()=>{oldDigit();oldConfirm();oldCancel();oldEnter();});
    expect(v.input().props.value).toBe('');
    expect(v.onQuantity).not.toHaveBeenCalled();
    act(()=>press(key+'7')());
    act(()=>press(prefix+'confirm-'+barcode)());
    expect(v.onQuantity.mock.calls).toEqual([[7]]);
  } finally {act(()=>v.renderer.unmount());}
});

test('committed external count change retires a pending keypad intent',()=>{
  const v=setup(3);
  const press=(id:string)=>v.renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  const prefix='basket-qty-keypad-',key='basket-qty-key-'+barcode+'-';
  try {
    act(()=>press(prefix+'open-'+barcode)());
    act(()=>press(key+'9')());
    const old=press(prefix+'confirm-'+barcode);
    v.update(4);
    act(()=>old());
    expect(v.onQuantity).not.toHaveBeenCalled();
    expect(v.input().props.value).toBe('4');
    expect(v.renderer.root.findAllByProps({testID:prefix+barcode})).toHaveLength(0);
  } finally {act(()=>v.renderer.unmount());}
});

test.each(['light','dark'] as const)('%s: rejected paste cannot apply the previous accepted quantity',scheme=>{
  const onQuantity=jest.fn();
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<QuantityEditor palette={getPosPalette(scheme)}
    barcode={barcode} description="Ürün" quantity={3} onQuantity={onQuantity}/>);});
  const input=()=>renderer.root.findByProps({testID:'basket-qty-input-'+barcode});
  const press=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  const prefix='basket-qty-keypad-';
  const applyId='basket-qty-apply-'+barcode;
  const warning=()=>renderer.root.findAllByProps({testID:'basket-qty-warning-'+barcode});
  try {
    act(()=>input().props.onChangeText('24'));
    for(const invalid of ['2.5','-5','1000','24abc']){
      act(()=>input().props.onChangeText(invalid));
      expect(input().props.value).toBe('24');
      expect(warning().length).toBeGreaterThan(0);
      act(()=>{press(applyId)();input().props.onSubmitEditing();});
      expect(onQuantity).not.toHaveBeenCalled();
    }
    const typedApply=press(applyId);
    act(()=>press(prefix+'open-'+barcode)());
    expect(renderer.root.findAllByProps({testID:applyId})).toHaveLength(0);
    act(()=>press('basket-qty-key-'+barcode+'-9')());
    act(()=>typedApply());
    expect(onQuantity).not.toHaveBeenCalled();
    act(()=>press(prefix+'cancel-'+barcode)());
    expect(input().props.value).toBe('24');
    expect(warning().length).toBeGreaterThan(0);
    act(()=>press(applyId)());
    expect(onQuantity).not.toHaveBeenCalled();
    act(()=>input().props.onChangeText('25'));
    expect(warning()).toHaveLength(0);
    act(()=>input().props.onSubmitEditing());
    expect(onQuantity.mock.calls).toEqual([[25]]);
  }finally{act(()=>renderer.unmount());}
});

test('a fresh valid keypad entry can replace a rejected keyboard paste',()=>{
  const v=setup(3);
  const press=(id:string)=>v.renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  try{
    act(()=>v.input().props.onChangeText('14'));
    act(()=>v.input().props.onChangeText('14.5'));
    act(()=>press('basket-qty-keypad-open-'+barcode)());
    act(()=>press('basket-qty-key-'+barcode+'-8')());
    act(()=>press('basket-qty-keypad-confirm-'+barcode)());
    expect(v.onQuantity.mock.calls).toEqual([[8]]);
    expect(v.renderer.root.findAllByProps({testID:'basket-qty-warning-'+barcode})).toHaveLength(0);
  }finally{act(()=>v.renderer.unmount());}
});

test('native length limit cannot turn an oversized paste into an accepted count',()=>{
  const v=setup(7);
  try{
    // React Native applies maxLength before invoking onChangeText. Reproduce
    // that boundary: a three-character cap would turn 1000 into 100.
    const nativePaste=(value:string)=>act(()=>{
      const props=v.input().props;
      props.onChangeText(value.slice(0,props.maxLength));
    });
    for(const oversized of ['1000','9999','0001','12345']){
      nativePaste(oversized);
      act(()=>v.apply().props.onPress());
      expect(v.onQuantity).not.toHaveBeenCalled();
      expect(v.input().props.value).toBe('7');
      expect(v.renderer.root.findAllByProps({testID:'basket-qty-warning-'+barcode}).length).toBeGreaterThan(0);
    }
    nativePaste('099');
    act(()=>v.apply().props.onPress());
    expect(v.onQuantity.mock.calls).toEqual([[99]]);
  }finally{act(()=>v.renderer.unmount());}
});

test('native overflow sentinel still accepts the exact maximum quantity',()=>{
  const v=setup(7);
  try{
    act(()=>v.input().props.onChangeText('999'));
    act(()=>v.apply().props.onPress());
    expect(v.onQuantity.mock.calls).toEqual([[999]]);
  }finally{act(()=>v.renderer.unmount());}
});
