import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer,{act} from 'react-test-renderer';
import SaleRecoveryIndicator from '../src/features/recovery/SaleRecoveryIndicator';
import {getPosPalette} from '../src/design-system/posTheme';
import {createSaleRecoveryRead,readSaleRecovery} from '../src/infrastructure/sqlite/SaleRecoveryRead';

// RN Jest does not guarantee a foreground app at mount. Model it explicitly.
const originalAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=originalAppState;});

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
