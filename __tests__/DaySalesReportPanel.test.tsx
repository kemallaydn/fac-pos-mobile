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
