import React from 'react';
import {AppState,type AppStateStatus} from 'react-native';
import ReactTestRenderer,{act} from 'react-test-renderer';
import SaleRecoveryIndicator from '../src/features/recovery/SaleRecoveryIndicator';
import {getPosPalette} from '../src/design-system/posTheme';
import {createSaleRecoveryRead,readSaleRecovery} from '../src/infrastructure/sqlite/SaleRecoveryRead';

// RN Jest does not guarantee a foreground app at mount. Model it explicitly.
const originalAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';jest.mocked(readSaleRecovery).mockReset();});
afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();AppState.currentState=originalAppState;});

jest.mock('../src/infrastructure/sqlite/SaleRecoveryRead',()=>({
  ...jest.requireActual('../src/infrastructure/sqlite/SaleRecoveryRead'),
  readSaleRecovery:jest.fn(),
}));

test('strict read adapter treats missing module, invalid results and errors as unavailable',async()=>{
  expect(await createSaleRecoveryRead(()=>undefined)()).toBe('UNAVAILABLE');
  for(const value of [null, true, {state:'EMPTY'}, 'UNKNOWN']) {
    expect(await createSaleRecoveryRead(()=>({read:async()=>value}))()).toBe('UNAVAILABLE');
  }
  expect(await createSaleRecoveryRead(()=>({read:async()=>{throw Error('disk');}}))()).toBe('UNAVAILABLE');
  for(const state of ['EMPTY','BLOCKED']) {
    expect(await createSaleRecoveryRead(()=>({read:async()=>state}))()).toBe(state);
  }
});

test('startup and explicit refresh report a device-wide obligation without any mutation',async()=>{
  jest.mocked(readSaleRecovery).mockReset().mockResolvedValueOnce('BLOCKED').mockResolvedValueOnce('UNAVAILABLE');
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<SaleRecoveryIndicator palette={getPosPalette('light')}/>);});
  const message=()=>renderer.root.findAllByProps({testID:'sale-recovery-message'})[0].props.children;
  expect(message()).toContain('çözümlenmemiş satış');
  const button=renderer.root.findAllByProps({testID:'sale-recovery-refresh'}).find(n=>typeof n.props.onPress==='function')!;
  await act(async()=>{button.props.onPress();});
  expect(message()).toContain('doğrulanamadı');
  expect(readSaleRecovery).toHaveBeenCalledTimes(2);
  act(()=>renderer.unmount());
});

function deferred<T>(){
  let resolve!:(value:T)=>void;
  let reject!:(error:unknown)=>void;
  const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}
const message=(r:ReactTestRenderer.ReactTestRenderer)=>
  r.root.findAllByProps({testID:'sale-recovery-message'})[0].props.children;
const refreshButton=(r:ReactTestRenderer.ReactTestRenderer)=>
  r.root.findAllByProps({testID:'sale-recovery-refresh'}).find(n=>typeof n.props.onPress==='function')!;

test('silent native read becomes unavailable, permits manual read, and never publishes late EMPTY',async()=>{
  jest.useFakeTimers();
  const scheduled=jest.spyOn(globalThis,'setTimeout');
  const cleared=jest.spyOn(globalThis,'clearTimeout');
  const old=deferred<'EMPTY'>();
  jest.mocked(readSaleRecovery).mockReturnValueOnce(old.promise).mockResolvedValueOnce('BLOCKED');
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<SaleRecoveryIndicator palette={getPosPalette('light')}/>);});
  expect(message(renderer)).toContain('kontrol ediliyor');
  expect(refreshButton(renderer).props.disabled).toBe(true);
  act(()=>{refreshButton(renderer).props.onPress();refreshButton(renderer).props.onPress();});
  expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  act(()=>{jest.advanceTimersByTime(5000);});
  expect(message(renderer)).toContain('doğrulanamadı');
  expect(refreshButton(renderer).props.disabled).toBe(false);
  await act(async()=>{refreshButton(renderer).props.onPress();refreshButton(renderer).props.onPress();});
  expect(message(renderer)).toContain('çözümlenmemiş satış');
  expect(readSaleRecovery).toHaveBeenCalledTimes(2);
  await act(async()=>{old.resolve('EMPTY');});
  expect(message(renderer)).toContain('çözümlenmemiş satış');
  act(()=>renderer.unmount());
  const deadlines=scheduled.mock.calls.flatMap((args,index)=>
    args[1]===5000?[scheduled.mock.results[index].value]:[]);
  expect(deadlines).toHaveLength(2);
  for(const deadline of deadlines)expect(cleared).toHaveBeenCalledWith(deadline);
});

test.each<AppStateStatus|null>(['background','inactive','unknown',null])('initial %s does not read native storage or allow manual refresh',async state=>{
  AppState.currentState=state;
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<SaleRecoveryIndicator palette={getPosPalette('dark')}/>);});
  expect(refreshButton(renderer).props.disabled).toBe(true);
  expect(message(renderer)).toContain('doğrulanamadı');
  await act(async()=>{refreshButton(renderer).props.onPress();});
  expect(readSaleRecovery).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('foreground epoch invalidates late read, background handler and unmounted handler',async()=>{
  jest.useFakeTimers();
  const scheduled=jest.spyOn(globalThis,'setTimeout');
  const cleared=jest.spyOn(globalThis,'clearTimeout');
  let emit!:(state:AppStateStatus)=>void;
  const remove=jest.fn();
  jest.spyOn(AppState,'addEventListener').mockImplementation((_name,listener)=>{
    emit=listener;return {remove};
  });
  const old=deferred<'EMPTY'>(),fresh=deferred<'BLOCKED'>();
  jest.mocked(readSaleRecovery).mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<SaleRecoveryIndicator palette={getPosPalette('light')}/>);});
  const press=refreshButton(renderer).props.onPress;
  act(()=>{AppState.currentState='background';emit('background');press();});
  expect(message(renderer)).toContain('doğrulanamadı');
  expect(refreshButton(renderer).props.disabled).toBe(true);
  expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  act(()=>{AppState.currentState='active';emit('active');emit('active');});
  expect(readSaleRecovery).toHaveBeenCalledTimes(2);
  await act(async()=>{old.resolve('EMPTY');});
  expect(message(renderer)).toContain('kontrol ediliyor');
  await act(async()=>{fresh.resolve('BLOCKED');});
  expect(message(renderer)).toContain('çözümlenmemiş satış');
  act(()=>renderer.unmount());
  act(()=>{press();emit('active');});
  expect(readSaleRecovery).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
  const deadlines=scheduled.mock.calls.flatMap((args,index)=>
    args[1]===5000?[scheduled.mock.results[index].value]:[]);
  expect(deadlines).toHaveLength(2);
  for(const deadline of deadlines)expect(cleared).toHaveBeenCalledWith(deadline);
});

test('native error and actual background before app event cannot produce EMPTY',async()=>{
  const pending=deferred<'EMPTY'>();
  jest.mocked(readSaleRecovery).mockRejectedValueOnce(Error('native')).mockReturnValueOnce(pending.promise);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<SaleRecoveryIndicator palette={getPosPalette('light')}/>);});
  expect(message(renderer)).toContain('doğrulanamadı');
  act(()=>{refreshButton(renderer).props.onPress();});
  AppState.currentState='background';
  await act(async()=>{pending.resolve('EMPTY');});
  expect(message(renderer)).toContain('doğrulanamadı');
  act(()=>renderer.unmount());
});

test('unmount cancels an outstanding five-second deadline even when native never replies',async()=>{
  jest.useFakeTimers();
  const scheduled=jest.spyOn(globalThis,'setTimeout');
  const cleared=jest.spyOn(globalThis,'clearTimeout');
  const old=deferred<'EMPTY'>();
  jest.mocked(readSaleRecovery).mockReturnValueOnce(old.promise);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(<SaleRecoveryIndicator palette={getPosPalette('light')}/>);});
  const deadlines=scheduled.mock.calls.flatMap((args,index)=>
    args[1]===5000?[scheduled.mock.results[index].value]:[]);
  expect(deadlines).toHaveLength(1);
  act(()=>renderer.unmount());
  expect(cleared).toHaveBeenCalledWith(deadlines[0]);
  await act(async()=>{old.resolve('EMPTY');jest.advanceTimersByTime(5000);});
  expect(readSaleRecovery).toHaveBeenCalledTimes(1);
});
