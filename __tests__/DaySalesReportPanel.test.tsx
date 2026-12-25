import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import DaySalesReportPanel, {formatReportMinor} from '../src/features/session/DaySalesReportPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import {readSaleRecovery} from '../src/infrastructure/sqlite/SaleRecoveryRead';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
jest.mock('../src/infrastructure/sqlite/SaleRecoveryRead',()=>({
  ...jest.requireActual('../src/infrastructure/sqlite/SaleRecoveryRead'),readSaleRecovery:jest.fn(),
}));
const originalAppState=AppState.currentState;
beforeEach(()=>{
  AppState.currentState='active';
  jest.mocked(readSaleRecovery).mockReset().mockResolvedValue('UNAVAILABLE');
});
afterEach(()=>{AppState.currentState=originalAppState;});
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const session:PosSessionSnapshot={
  accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Operator'},
  context:{userId,merchants:[{id:merchantId,name:'Merchant',role:'MANAGER',
    stores:[{id:storeId,name:'Store',code:'S'}]}]},
};
function component(snapshot:PosSessionSnapshot) {
  return <DaySalesReportPanel palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={snapshot} merchantId={merchantId} storeId={storeId}/>;
}

test('exact formatting preserves signed 64-bit maximum',()=>{
  expect(formatReportMinor('9223372036854775807',2)).toBe('92.233.720.368.547.758,07');
  expect(formatReportMinor('1',3)).toBe('0,001');
  expect(formatReportMinor('1000',0)).toBe('1.000');
});
test('manager manually loads a report and denied reload clears it',async()=>{
  const report=jest.fn().mockResolvedValueOnce({sales:{merchantId,storeId,day:'2026-11-24',
    zone:'Europe/Istanbul',start:'2026-11-23T21:00:00Z',endExclusive:'2026-11-24T21:00:00Z',
    asOf:'2026-11-24T12:00:00Z',basis:'QUOTE_BOUND_RESERVATION_DAY',unboundReservationCount:'2',currencies:[{currency:'TRY',minorDigits:2,completedCount:1,pendingCount:0,reconciliationCount:0,completedNetMinor:'10000',completedTaxMinor:'2000',completedGrossMinor:'12000',completedCashMinor:'0',completedCardMinor:'12000',pendingConfirmedMinor:'0',reconciliationConfirmedMinor:'0',unresolvedRequestedMinor:'0'}]},refunds:[{currency:'TRY',minorDigits:2,confirmedRefundMinor:'2000',refundedCashMinor:'0',refundedCardMinor:'2000',retainedCompletedMinor:'10000',unresolvedRefundRequestedMinor:'0',refundReviewSaleCount:0,excludedConfirmedRefundMinor:'0',excludedUnresolvedRefundMinor:'0',excludedReviewSaleCount:0}]})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'));
  jest.mocked(createPosApiClient).mockReturnValue(
    {daySalesRefundReport:report} as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  expect(report).not.toHaveBeenCalled();
  const date=renderer.root.findAllByProps({testID:'day-sales-date'})
    .find(node=>typeof node.props.onChangeText==='function')!;
  act(()=>{date.props.onChangeText('2026-11-24');});
  const load=()=>renderer.root.findAllByProps({testID:'day-sales-load'})
    .find(node=>typeof node.props.onPress==='function')!;
  await act(async()=>{load().props.onPress();});
  expect(report).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,day:'2026-11-24'});
  expect(renderer.root.findAllByProps({testID:'day-sales-result'}).length).toBeGreaterThan(0);
  expect(renderer.root.findAllByProps({testID:'day-sales-retained'})[0].props.children).toContain('100,00 TRY');
  await act(async()=>{load().props.onPress();});
  expect(renderer.root.findAllByProps({testID:'day-sales-result'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID:'day-sales-notice'})[0].props.children).toContain('kapalı');
  act(()=>renderer.unmount());
});
test('cashier cannot see or call report',()=>{
  const cashier:PosSessionSnapshot={...session,context:{...session.context,
    merchants:session.context.merchants.map(m=>({...m,role:'CASHIER'}))}};
  jest.mocked(createPosApiClient).mockClear();
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(cashier));});
  expect(renderer.toJSON()).toBeNull();
  expect(createPosApiClient).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('cash detail load shows missing evidence and clears on date change',async()=>{
  const report=jest.fn().mockResolvedValue({sales:{merchantId,storeId,day:'2026-11-24',
    zone:'Europe/Istanbul',start:'2026-11-23T21:00:00Z',endExclusive:'2026-11-24T21:00:00Z',
    asOf:'2026-11-24T12:00:00Z',basis:'QUOTE_BOUND_RESERVATION_DAY',unboundReservationCount:'0',
    currencies:[{currency:'TRY',minorDigits:2,completedCount:1,pendingCount:0,reconciliationCount:0,
      completedNetMinor:'10000',completedTaxMinor:'2000',completedGrossMinor:'12000',completedCashMinor:'7000',
      completedCardMinor:'5000',pendingConfirmedMinor:'0',reconciliationConfirmedMinor:'0',unresolvedRequestedMinor:'0'}]},
    refunds:[{currency:'TRY',minorDigits:2,confirmedRefundMinor:'0',refundedCashMinor:'0',refundedCardMinor:'0',
      retainedCompletedMinor:'12000',unresolvedRefundRequestedMinor:'0',refundReviewSaleCount:0,
      excludedConfirmedRefundMinor:'0',excludedUnresolvedRefundMinor:'0',excludedReviewSaleCount:0}],
    cashFunding:[{currency:'TRY',minorDigits:2,bucket:'COMPLETED',recordedCount:1,missingCount:1,
      recordedAppliedMinor:'5000',missingAppliedMinor:'2000',recordedReceivedMinor:'7000',
      recordedChangeMinor:'2000',detailComplete:false}]});
  const legacy=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue(
    {daySalesCashReport:report,daySalesRefundReport:legacy} as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const date=()=>renderer.root.findAllByProps({testID:'day-sales-date'})
    .find(node=>typeof node.props.onChangeText==='function')!;
  act(()=>{date().props.onChangeText('2026-11-24');});
  const load=renderer.root.findAllByProps({testID:'day-sales-cash-load'})
    .find(node=>typeof node.props.onPress==='function')!;
  await act(async()=>{load.props.onPress();});
  expect(report).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,day:'2026-11-24'});
  expect(legacy).not.toHaveBeenCalled();
  expect(renderer.root.findAllByProps({testID:'day-sales-cash-detail'}).length).toBeGreaterThan(0);
  expect(renderer.root.findAllByProps({testID:'day-sales-cash-missing'})[0].props.children).toContain('Alınan ve para üstü bilinmiyor.');
  act(()=>{date().props.onChangeText('2026-11-25');});
  expect(renderer.root.findAllByProps({testID:'day-sales-cash-detail'})).toHaveLength(0);
  act(()=>renderer.unmount());
});

const emptyReport=(day:string)=>{
  const start=Date.parse(day+'T00:00:00+03:00');
  return {sales:{merchantId,storeId,day,zone:'Europe/Istanbul',
    start:new Date(start).toISOString(),endExclusive:new Date(start+86400000).toISOString(),
    asOf:new Date(start+15*3600000).toISOString(),basis:'QUOTE_BOUND_RESERVATION_DAY',
    unboundReservationCount:'0',currencies:[]},refunds:[]};
};

test.each(['light','dark'] as const)(
  '%s consumed, disabled and prior-scope report callbacks cannot replace current results',
  async scheme=>{
    const firstDay='2026-11-24';
    const original=emptyReport(firstDay);
    let resolve!:(value:typeof original)=>void;
    const pending=new Promise<typeof original>(r=>{resolve=r;});
    const standard=jest.fn().mockReturnValueOnce(pending).mockResolvedValue(original);
    const cash=jest.fn().mockResolvedValue({...original,cashFunding:[]});
    jest.mocked(createPosApiClient).mockReturnValue({
      daySalesRefundReport:standard,daySalesCashReport:cash,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const element=(snapshot:PosSessionSnapshot)=><DaySalesReportPanel
      palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
      session={snapshot} merchantId={merchantId} storeId={storeId}/>;
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    act(()=>{renderer=ReactTestRenderer.create(element(session));});
    const press=(id:string)=>renderer.root.findAllByProps({testID:id})
      .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
    const type=(value:string)=>act(()=>renderer.root.findAllByProps({testID:'day-sales-date'})
      .find(node=>typeof node.props.onChangeText==='function')!.props.onChangeText(value));
    const result=()=>renderer.root.findAllByProps({testID:'day-sales-result'});
    try {
      type(firstDay);
      const oldNormal=press('day-sales-load'),oldCash=press('day-sales-cash-load');
      act(()=>{oldNormal();oldCash();});
      expect(standard).toHaveBeenCalledTimes(1);
      expect(cash).not.toHaveBeenCalled();
      const disabledNormal=press('day-sales-load'),disabledCash=press('day-sales-cash-load');
      await act(async()=>{resolve(original);await pending;});
      expect(result().length).toBeGreaterThan(0);
      await act(async()=>{oldNormal();oldCash();disabledNormal();disabledCash();});
      expect(standard).toHaveBeenCalledTimes(1);
      expect(cash).not.toHaveBeenCalled();
      expect(readSaleRecovery).toHaveBeenCalledTimes(1);
      expect(result().length).toBeGreaterThan(0);

      const priorDateNormal=press('day-sales-load'),priorDateCash=press('day-sales-cash-load');
      type('2026-11-25');
      type(firstDay);
      await act(async()=>{priorDateNormal();priorDateCash();});
      expect(standard).toHaveBeenCalledTimes(1);
      expect(cash).not.toHaveBeenCalled();
      expect(result()).toHaveLength(0);
      await act(async()=>{press('day-sales-cash-load')();});
      expect(cash).toHaveBeenCalledTimes(1);
      expect(cash).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,day:firstDay});
      expect(result().length).toBeGreaterThan(0);
      const priorSession=press('day-sales-load');
      act(()=>renderer.update(element({...session,accessToken:'rotated-test'})));
      act(()=>renderer.update(element(session)));
      await act(async()=>{priorSession();oldNormal();oldCash();});
      expect(standard).toHaveBeenCalledTimes(1);
      expect(cash).toHaveBeenCalledTimes(1);
      expect(result()).toHaveLength(0);
      await act(async()=>{press('day-sales-load')();});
      expect(standard).toHaveBeenCalledTimes(2);
      expect(result().length).toBeGreaterThan(0);
      expect(readSaleRecovery).toHaveBeenCalledTimes(3);
    } finally {act(()=>renderer.unmount());}
  },
);

test('initial report action is usable and only a fresh action retries an error',async()=>{
  const report=jest.fn().mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
    .mockImplementation(async (query:{day:string})=>emptyReport(query.day));
  jest.mocked(createPosApiClient).mockReturnValue({
    daySalesRefundReport:report,
  } as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const load=()=>renderer.root.findAllByProps({testID:'day-sales-load'})
    .find(node=>typeof node.props.onPress==='function')!.props.onPress as ()=>void;
  try {
    const old=load();
    await act(async()=>{old();});
    expect(report).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByProps({testID:'day-sales-notice'}).length).toBeGreaterThan(0);
    await act(async()=>{old();});
    expect(report).toHaveBeenCalledTimes(1);
    expect(readSaleRecovery).not.toHaveBeenCalled();
    await act(async()=>{load()();});
    expect(report).toHaveBeenCalledTimes(2);
    expect(renderer.root.findAllByProps({testID:'day-sales-result'}).length).toBeGreaterThan(0);
    expect(renderer.root.findAllByProps({testID:'day-sales-notice'})).toHaveLength(0);
    expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  } finally {act(()=>renderer.unmount());}
});

test('Istanbul date shortcuts use action time and never read until explicit report action',async()=>{
  const clock=jest.spyOn(Date,'now').mockReturnValue(Date.parse('2026-12-24T20:59:59Z'));
  const report=jest.fn().mockImplementation(async (query:{day:string})=>emptyReport(query.day));
  jest.mocked(createPosApiClient).mockReturnValue({daySalesRefundReport:report} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const date=()=>renderer.root.findAllByProps({testID:'day-sales-date'}).find(n=>typeof n.props.onChangeText==='function')!;
  const press=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!.props.onPress as ()=>void;
  try{
    expect(date().props.value).toBe('2026-12-24');
    clock.mockReturnValue(Date.parse('2026-12-24T21:00:00Z'));
    act(()=>press('day-sales-today')());
    expect(date().props.value).toBe('2026-12-25');
    expect(report).not.toHaveBeenCalled();
    act(()=>press('day-sales-yesterday')());
    expect(date().props.value).toBe('2026-12-24');
    expect(report).not.toHaveBeenCalled();
    await act(async()=>press('day-sales-load')());
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,day:'2026-12-24'});
    expect(renderer.root.findAllByProps({testID:'day-sales-result'}).length).toBeGreaterThan(0);
    act(()=>press('day-sales-yesterday')());
    expect(renderer.root.findAllByProps({testID:'day-sales-result'}).length).toBeGreaterThan(0);
    act(()=>press('day-sales-today')());
    expect(renderer.root.findAllByProps({testID:'day-sales-result'})).toHaveLength(0);
    expect(report).toHaveBeenCalledTimes(1);
  } finally {act(()=>renderer.unmount());clock.mockRestore();}
});

test('a date change retires in-flight report and obsolete shortcut/input callbacks',async()=>{
  const clock=jest.spyOn(Date,'now').mockReturnValue(Date.parse('2026-12-24T21:00:00Z'));
  let resolve!:(value:ReturnType<typeof emptyReport>)=>void;
  const report=jest.fn().mockReturnValueOnce(new Promise(r=>{resolve=r;}))
    .mockImplementation(async (query:{day:string})=>emptyReport(query.day));
  jest.mocked(createPosApiClient).mockReturnValue({daySalesRefundReport:report} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const date=()=>renderer.root.findAllByProps({testID:'day-sales-date'}).find(n=>typeof n.props.onChangeText==='function')!;
  const press=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!.props.onPress as ()=>void;
  try{
    const oldInput=date().props.onChangeText,oldYesterday=press('day-sales-yesterday');
    act(()=>press('day-sales-load')());
    act(()=>press('day-sales-yesterday')());
    expect(date().props.value).toBe('2026-12-24');
    await act(async()=>{resolve(emptyReport('2026-12-25'));});
    expect(renderer.root.findAllByProps({testID:'day-sales-result'})).toHaveLength(0);
    act(()=>press('day-sales-today')());
    act(()=>{oldInput('2026-12-23');oldYesterday();});
    expect(date().props.value).toBe('2026-12-25');
    await act(async()=>press('day-sales-load')());
    expect(report).toHaveBeenCalledTimes(2);
    expect(renderer.root.findAllByProps({testID:'day-sales-result'}).length).toBeGreaterThan(0);
    expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  } finally {act(()=>renderer.unmount());clock.mockRestore();}
});
