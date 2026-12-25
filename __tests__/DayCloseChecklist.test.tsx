import React from 'react';
import {AppState,type AppStateStatus} from 'react-native';
import ReactTestRenderer,{act} from 'react-test-renderer';
import DaySalesReportPanel from '../src/features/session/DaySalesReportPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient,type DaySalesRefundReport} from '../src/infrastructure/http/PosApiClient';
import {readSaleRecovery,type SaleRecoveryState} from '../src/infrastructure/sqlite/SaleRecoveryRead';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import fixture from '../tests/fixtures/day-close.sample.json';

jest.mock('../src/infrastructure/http/PosApiClient',()=>({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),createPosApiClient:jest.fn(),
}));
jest.mock('../src/infrastructure/sqlite/SaleRecoveryRead',()=>({
  ...jest.requireActual('../src/infrastructure/sqlite/SaleRecoveryRead'),readSaleRecovery:jest.fn(),
}));

const merchantId=fixture.report.sales.merchantId,storeId=fixture.report.sales.storeId;
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470',otherStore='00000000-0000-0000-0000-000000000020';
const session:PosSessionSnapshot={accessToken:'sample-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Sample operator'},context:{userId,merchants:[{id:merchantId,name:'Sample merchant',
    role:'MANAGER',stores:[{id:storeId,name:'Sample store',code:'S'},{id:otherStore,name:'Other store',code:'O'}]}]}};
type Props=React.ComponentProps<typeof DaySalesReportPanel>;
const defaults:Props={palette:getPosPalette('light'),baseUrl:'https://pos.example.test',session,merchantId,storeId};
const response=():DaySalesRefundReport=>JSON.parse(JSON.stringify(fixture.report));
const originalAppState=AppState.currentState;
beforeEach(()=>{
  AppState.currentState='active';
  jest.mocked(createPosApiClient).mockReset();
  jest.mocked(readSaleRecovery).mockReset().mockResolvedValue('UNAVAILABLE');
});
afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();AppState.currentState=originalAppState;});

function client(read=jest.fn().mockResolvedValue(response())){
  jest.mocked(createPosApiClient).mockReturnValue({daySalesRefundReport:read} as unknown as ReturnType<typeof createPosApiClient>);
  return read;
}
function mount(overrides:Partial<Props>={}){
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<DaySalesReportPanel {...defaults} {...overrides}/>);});
  act(()=>{date(renderer).props.onChangeText('2026-11-24');});
  return renderer;
}
const node=(renderer:ReactTestRenderer.ReactTestRenderer,id:string)=>renderer.root.findAllByProps({testID:id})[0];
const date=(renderer:ReactTestRenderer.ReactTestRenderer)=>renderer.root.findAllByProps({testID:'day-sales-date'})
  .find(item=>typeof item.props.onChangeText==='function')!;
const button=(renderer:ReactTestRenderer.ReactTestRenderer)=>renderer.root.findAllByProps({testID:'day-sales-load'})
  .find(item=>typeof item.props.onPress==='function')!;
const absent=(renderer:ReactTestRenderer.ReactTestRenderer,id:string)=>expect(renderer.root.findAllByProps({testID:id})).toHaveLength(0);
const actions=(renderer:ReactTestRenderer.ReactTestRenderer)=>[...new Set(renderer.root
  .findAll(item=>typeof item.props.onPress==='function').map(item=>item.props.testID))];
const load=async(renderer:ReactTestRenderer.ReactTestRenderer)=>{await act(async()=>{button(renderer).props.onPress();});};
function deferred<T>(){
  let resolve!:(value:T)=>void;
  const promise=new Promise<T>(accept=>{resolve=accept;});
  return {promise,resolve};
}
function changeScope(renderer:ReactTestRenderer.ReactTestRenderer,kind:string){
  if(kind==='date'){date(renderer).props.onChangeText('2026-11-25');return;}
  const overrides:Partial<Props>=kind==='store'?{storeId:otherStore}:kind==='origin'?{baseUrl:'https://other.example.test'}:
    {session:{...session,accessToken:'new-session-token'}};
  renderer.update(<DaySalesReportPanel {...defaults} {...overrides}/>);
}

test('manual report load adds separate currency exceptions and device-wide recovery without any close control',async()=>{
  const read=client();jest.mocked(readSaleRecovery).mockResolvedValue('BLOCKED');
  const renderer=mount();
  expect(read).not.toHaveBeenCalled();expect(readSaleRecovery).not.toHaveBeenCalled();
  absent(renderer,'day-close-checklist');
  await load(renderer);
  expect(read).toHaveBeenCalledTimes(1);expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  expect(node(renderer,'day-close-local-state').props.children).toContain('çözümlenmemiş');
  expect(node(renderer,'day-close-unbound').props.children).toContain('9007199254740993');
  expect(node(renderer,'day-close-exception-TRY-2-UNRESOLVED_SALE_REQUESTS').props.children).toContain('9,00 TRY');
  expect(node(renderer,'day-close-exception-TRY-2-UNRESOLVED_REFUND_REQUESTS').props.children).toContain('4,00 TRY');
  expect(node(renderer,'day-close-currency-JPY-0')).toBeDefined();
  expect(node(renderer,'day-close-no-authority').props.children).toContain('Bu ekrandan gün sonu kapatılamaz');
  expect(actions(renderer)).toEqual(['day-sales-today','day-sales-yesterday','day-sales-load','day-sales-cash-load']);
  act(()=>renderer.unmount());
});

test.each(['UNAVAILABLE','reject','invalid'])('native %s retains the report and never manufactures an empty journal',async state=>{
  client();
  if(state==='reject')jest.mocked(readSaleRecovery).mockRejectedValue(new Error('storage'));
  else jest.mocked(readSaleRecovery).mockResolvedValue(state as SaleRecoveryState);
  const renderer=mount();await load(renderer);
  expect(node(renderer,'day-sales-result')).toBeDefined();
  expect(node(renderer,'day-close-local-state').props.children).toContain('doğrulanamadı');
  expect(node(renderer,'day-close-local-state').props.children).not.toContain('bulunmadı');
  act(()=>renderer.unmount());
});

test('zero exceptions with an empty local journal still provide no closing authorization',async()=>{
  const clean=response();
  const report={sales:{...clean.sales,unboundReservationCount:'0',currencies:[clean.sales.currencies[1]]},refunds:[clean.refunds[1]]};
  client(jest.fn().mockResolvedValue(report));jest.mocked(readSaleRecovery).mockResolvedValue('EMPTY');
  const renderer=mount();await load(renderer);
  expect(node(renderer,'day-close-no-exceptions')).toBeDefined();
  expect(node(renderer,'day-close-local-state').props.children).toContain('bulunmadı');
  expect(node(renderer,'day-close-no-authority').props.children).toContain('sıfır olması kapatma onayı vermez');
  expect(actions(renderer)).toEqual(['day-sales-today','day-sales-yesterday','day-sales-load','day-sales-cash-load']);
  act(()=>renderer.unmount());
});

test('a hung native read is bounded independently and a late result after timeout is discarded',async()=>{
  jest.useFakeTimers();
  const waiting=deferred<SaleRecoveryState>();
  const read=client();jest.mocked(readSaleRecovery).mockReturnValue(waiting.promise);
  const renderer=mount();await load(renderer);
  expect(node(renderer,'day-close-local-state').props.children).toContain('kontrol ediliyor');
  expect(button(renderer).props.disabled).toBe(false);
  act(()=>{jest.advanceTimersByTime(5000);});
  expect(node(renderer,'day-close-local-state').props.children).toContain('doğrulanamadı');
  await act(async()=>{waiting.resolve('EMPTY');});
  expect(node(renderer,'day-close-local-state').props.children).toContain('doğrulanamadı');
  expect(read).toHaveBeenCalledTimes(1);expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  act(()=>renderer.unmount());
});

test.each(['date','store','session','origin'])('%s change discards an in-flight report before reading native storage',async kind=>{
  const waiting=deferred<DaySalesRefundReport>();const read=client(jest.fn().mockReturnValue(waiting.promise));
  const renderer=mount();await load(renderer);
  act(()=>{changeScope(renderer,kind);});
  await act(async()=>{waiting.resolve(response());});
  absent(renderer,'day-sales-result');absent(renderer,'day-close-checklist');
  expect(readSaleRecovery).not.toHaveBeenCalled();expect(read).toHaveBeenCalledTimes(1);
  act(()=>renderer.unmount());
});

test.each(['date','store','session','origin'])('%s change also discards a late native summary',async kind=>{
  const waiting=deferred<SaleRecoveryState>();client();jest.mocked(readSaleRecovery).mockReturnValue(waiting.promise);
  const renderer=mount();await load(renderer);
  expect(node(renderer,'day-close-local-state').props.children).toContain('kontrol ediliyor');
  act(()=>{changeScope(renderer,kind);});
  await act(async()=>{waiting.resolve('BLOCKED');});
  absent(renderer,'day-sales-result');absent(renderer,'day-close-checklist');
  act(()=>renderer.unmount());
});

test('background invalidates loaded data and native work; returning active does not fetch automatically',async()=>{
  let change!:(state:AppStateStatus)=>void;
  jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{
    change=listener;return {remove:jest.fn()};
  });
  const waiting=deferred<SaleRecoveryState>();const read=client();jest.mocked(readSaleRecovery).mockReturnValue(waiting.promise);
  const renderer=mount();await load(renderer);
  act(()=>{AppState.currentState='background';change('background');});
  await act(async()=>{waiting.resolve('BLOCKED');});
  absent(renderer,'day-close-checklist');absent(renderer,'day-sales-result');
  act(()=>{AppState.currentState='active';change('active');});
  expect(read).toHaveBeenCalledTimes(1);expect(readSaleRecovery).toHaveBeenCalledTimes(1);
  absent(renderer,'day-close-checklist');
  act(()=>renderer.unmount());
});

test.each<AppStateStatus|null>(['background','inactive','unknown',null])('initial foreground %s cannot call either reader',async state=>{
  AppState.currentState=state;const read=client();
  const renderer=mount();
  expect(button(renderer).props.disabled).toBe(true);
  await load(renderer);
  expect(read).not.toHaveBeenCalled();expect(readSaleRecovery).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('actual foreground is checked again when the report resolves even before its event arrives',async()=>{
  const waiting=deferred<DaySalesRefundReport>();client(jest.fn().mockReturnValue(waiting.promise));
  const renderer=mount();await load(renderer);
  AppState.currentState='background';
  await act(async()=>{waiting.resolve(response());});
  absent(renderer,'day-sales-result');expect(readSaleRecovery).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('permission loss before report completion hides the panel and never starts native inspection',async()=>{
  const waiting=deferred<DaySalesRefundReport>();client(jest.fn().mockReturnValue(waiting.promise));
  const renderer=mount();await load(renderer);
  const cashier:PosSessionSnapshot={...session,context:{...session.context,
    merchants:session.context.merchants.map(row=>({...row,role:'CASHIER'}))}};
  act(()=>renderer.update(<DaySalesReportPanel {...defaults} session={cashier}/>));
  await act(async()=>{waiting.resolve(response());});
  expect(renderer.toJSON()).toBeNull();expect(readSaleRecovery).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('malformed assessment input is not shown and does not trigger native inspection',async()=>{
  const invalid={...response(),refunds:[]};client(jest.fn().mockResolvedValue(invalid));
  const renderer=mount();await load(renderer);
  absent(renderer,'day-sales-result');absent(renderer,'day-close-checklist');
  expect(node(renderer,'day-sales-notice').props.children).toContain('doğrulanamadı');
  expect(readSaleRecovery).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('CASHIER cannot render the panel or trigger a report or local read',()=>{
  const cashier:PosSessionSnapshot={...session,context:{...session.context,
    merchants:session.context.merchants.map(row=>({...row,role:'CASHIER'}))}};
  client();let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(<DaySalesReportPanel {...defaults} session={cashier}/>);});
  expect(renderer.toJSON()).toBeNull();expect(createPosApiClient).not.toHaveBeenCalled();
  expect(readSaleRecovery).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});
