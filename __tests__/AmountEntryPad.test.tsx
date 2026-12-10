import React from 'react';
import ReactTestRenderer,{act} from 'react-test-renderer';
import AmountEntryPad from '../src/features/cashier/AmountEntryPad';
import {applyAmountKey,formatEntryMinor,parseEntryMinor,positiveEntryMinor} from '../src/domain/sales/amountEntry';
import {getPosPalette} from '../src/design-system/posTheme';

const unit={code:'TRY',minorDigits:2};
test('decimal entry uses caller scale and exact int64 bounds without truncation',()=>{
  expect(parseEntryMinor(unit,'12.3')).toBe('1230');
  expect(parseEntryMinor(unit,'0.01')).toBe('1');
  expect(formatEntryMinor(unit,'9223372036854775807')).toBe('92233720368547758.07');
  expect(parseEntryMinor(unit,'92233720368547758.07')).toBe('9223372036854775807');
  for(const value of ['','1.','1.234','01','-1','1e3','1,5','92233720368547758.08']){
    expect(()=>parseEntryMinor(unit,value)).toThrow();
  }
  expect(positiveEntryMinor(unit,'0.00')).toBeNull();
  expect(parseEntryMinor({code:'JPY',minorDigits:0},'12')).toBe('12');
  expect(()=>parseEntryMinor({code:'JPY',minorDigits:0},'12.1')).toThrow();
});
test('clear, backspace, decimal and multi-zero keys refuse partial invalid changes',()=>{
  expect(applyAmountKey(unit,'','.' )).toBe('0.');
  expect(applyAmountKey(unit,'0.','1')).toBe('0.1');
  expect(applyAmountKey(unit,'0.1','00')).toBe('0.1');
  expect(applyAmountKey(unit,'0.1','0')).toBe('0.10');
  expect(applyAmountKey(unit,'0.10','.')).toBe('0.10');
  expect(applyAmountKey(unit,'1','000')).toBe('1000');
  expect(applyAmountKey(unit,'92233720368547758.0','8')).toBe('92233720368547758.0');
  expect(applyAmountKey(unit,'12.30','BACKSPACE')).toBe('12.3');
  expect(applyAmountKey(unit,'12.30','CLEAR')).toBe('');
});
test.each(['light','dark'] as const)('%s keypad accepts exact cents once and cancel never accepts',scheme=>{
  const onAccept=jest.fn(),onCancel=jest.fn();
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const view=(entryId:string)=><AmountEntryPad palette={getPosPalette(scheme)} entryId={entryId}
    currency={unit} onAccept={onAccept} onCancel={onCancel}/>;
  act(()=>{renderer=ReactTestRenderer.create(view('first'));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>node.props.accessibilityRole==='button')!;
  const tap=(id:string)=>{act(()=>{button(id).props.onPress();});};
  try{
    expect(button('amount-entry-accept').props.disabled).toBe(true);
    tap('amount-key-1');tap('amount-key-2');tap('amount-key-decimal');
    expect(button('amount-entry-accept').props.disabled).toBe(true);
    tap('amount-key-3');tap('amount-key-4');
    const oldAccept=button('amount-entry-accept').props.onPress;
    act(()=>{oldAccept();oldAccept();});
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onAccept).toHaveBeenCalledWith('1234');
    expect(onCancel).not.toHaveBeenCalled();
    act(()=>{renderer.update(view('second'));});
    tap('amount-key-5');const stale=button('amount-entry-accept').props.onPress;
    act(()=>{renderer.update(view('third'));});
    act(()=>{stale();});
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(button('amount-entry-accept').props.disabled).toBe(true);
    tap('amount-key-2');
    const cancel=button('amount-entry-cancel').props.onPress;
    act(()=>{cancel();cancel();});
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onAccept).toHaveBeenCalledTimes(1);
  }finally{act(()=>renderer.unmount());}
});
