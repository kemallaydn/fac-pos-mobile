import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalProductAdminPanel from '../src/features/catalog/InternalProductAdminPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalRegisteredProduct,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const userId = 'de36c09a-4d17-43e5-ac58-75543358ac82';
const merchantId = '7f19de48-e32b-457f-9291-f4a27d8dc879';
const storeId = '82f10c5a-915c-4be7-bafa-d505e0306237';
const productId = 'b0b3e55d-28f8-4f6c-9852-aa7c1c07b995';
const sample: InternalRegisteredProduct = {
  id: productId, merchantId, sku: 'SKU-01', description: 'Elma', barcode: '000123',
};

function authorized(role: 'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR' = 'OWNER'): PosSessionSnapshot {
  return {
    accessToken: 'TOKEN_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Yönetici'},
    context: {userId, merchants: [
      {id: merchantId, name: 'Dahili Market', role,
        stores: [{id: storeId, code: '01', name: 'Merkez'}]},
    ]},
  };
}
function setClient(registerInternalProduct: jest.Mock) {
  jest.mocked(createPosApiClient).mockReturnValue({
    registerInternalProduct,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(session: PosSessionSnapshot = authorized(), scheme:'light'|'dark'='light') {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const component = (current:PosSessionSnapshot, store=storeId,
    url='https://pos.example.test') => (
      <InternalProductAdminPanel
        session={current} merchantId={merchantId} storeId={store}
        baseUrl={url} palette={getPosPalette(scheme)}
      />
    );
  act(() => {renderer = ReactTestRenderer.create(component(session));});
  const button = () => renderer.root.findAllByProps({testID: 'internal-product-submit'})
    .find(x => typeof x.props.onPress === 'function')!;
  const input = (field: string, value: string) => {
    act(() => {
      renderer.root.findByProps({testID:'internal-product-'+field})
        .props.onChangeText(value);
    });
  };
  const fill = () => {
    input('sku', 'SKU-01'); input('description', 'Elma');
    input('barcode', '000123');
  };
  const notice = () => renderer.root.findAllByProps({testID:'internal-product-notice'});
  const saved = () => renderer.root.findAllByProps({testID:'internal-product-saved'});
  return {renderer, button, input, fill, notice, saved,
    update: (s:PosSessionSnapshot, store=storeId, url='https://pos.example.test') => {
      act(() => {renderer.update(component(s,store,url));});
    }};
}

test.each(['light','dark'] as const)(
  '%s: explicit OWNER product identity write is once and remains unpriced', async scheme => {
    const register = jest.fn().mockResolvedValue(sample);
    setClient(register);
    const view = render(authorized(), scheme);
    try {
      expect(view.button().props.disabled).toBe(true);
      view.fill();
      expect(view.button().props.disabled).toBe(false);
      await act(async () => {view.button().props.onPress();});
      expect(register).toHaveBeenCalledTimes(1);
      expect(register).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,sku:'SKU-01',
        description:'Elma',barcode:'000123',
      });
      // React Test Renderer can expose composite+host Text with the same testID.
      expect(view.saved().length).toBeGreaterThan(0);
      expect(String(view.notice()[0].props.children)).toMatch(/Fiyat, stok, KDV ve satış yetkisi henüz yok/);
      expect(view.button().props.disabled).toBe(true);
      expect(JSON.stringify(view.renderer.toJSON())).not.toMatch(/Ödeme onaylandı|Ödenecek tutar: [0-9]/);
    } finally {act(() => view.renderer.unmount());}
  },
);

test.each(['MANAGER','OWNER'] as const)('%s with valid store can open voluntary form', role => {
  setClient(jest.fn());
  const view = render(authorized(role));
  expect(view.renderer.root.findAllByProps({testID:'internal-product-admin'}))
    .not.toHaveLength(0);
  act(() => view.renderer.unmount());
});

test.each(['CASHIER','AUDITOR'] as const)('%s cannot access admin form or submit', role => {
  const register = jest.fn(); setClient(register);
  const view = render(authorized(role));
  expect(view.renderer.root.findAllByProps({testID:'internal-product-admin'}))
    .toHaveLength(0);
  expect(register).not.toHaveBeenCalled();
  act(() => view.renderer.unmount());
});

test('forged store or expired/wrong user context never shows input', () => {
  const register=jest.fn();setClient(register);
  const view=render(authorized());
  view.update(authorized(), 'ba2f877b-d52c-42c7-9ca2-0136c475954d');
  expect(view.renderer.root.findAllByProps({testID:'internal-product-admin'})).toHaveLength(0);
  view.update({...authorized(), context: {...authorized().context, userId: storeId}});
  expect(view.renderer.root.findAllByProps({testID:'internal-product-admin'})).toHaveLength(0);
  view.update({...authorized(), accessTokenExpiresAt:'2020-01-01T00:00:00Z'});
  expect(view.renderer.root.findAllByProps({testID:'internal-product-admin'})).toHaveLength(0);
  expect(register).not.toHaveBeenCalled();
  act(() => view.renderer.unmount());
});

test('double tap or retained callback never doubles administrative POST', async () => {
  let resolve!: (value:InternalRegisteredProduct) => void;
  const pending=new Promise<InternalRegisteredProduct>(r=>{resolve=r;});
  const register=jest.fn().mockReturnValue(pending);
  setClient(register);
  const view=render();
  view.fill();
  const press=view.button().props.onPress as () => void;
  act(() => {press();press();press();});
  expect(register).toHaveBeenCalledTimes(1);
  await act(async()=>{resolve(sample);await pending;});
  // React Test Renderer can expose composite+host Text with the same testID.
      expect(view.saved().length).toBeGreaterThan(0);
  act(()=>{press();});
  expect(register).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('A to B to A token session cannot revive delayed product response', async () => {
  let resolve!:(value:InternalRegisteredProduct)=>void;
  const pending=new Promise<InternalRegisteredProduct>(r=>{resolve=r;});
  const register=jest.fn().mockReturnValue(pending);
  setClient(register);
  const original=authorized();
  const view=render(original);
  view.fill();
  act(()=>{view.button().props.onPress();});
  const other={...original,accessToken:'TOKEN_B'};
  view.update(other);
  view.update(original);
  await act(async()=>{resolve(sample);await pending;});
  expect(view.saved()).toHaveLength(0);
  expect(view.notice()).toHaveLength(0);
  expect(view.button().props.disabled).toBe(true);
  expect(register).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('mutating bearer in the same session object revokes old callback before rerender', async () => {
  let resolve!:(value:InternalRegisteredProduct)=>void;
  const pending=new Promise<InternalRegisteredProduct>(r=>{resolve=r;});
  const register=jest.fn().mockReturnValue(pending);
  setClient(register);
  const live=authorized() as {accessToken:string} & PosSessionSnapshot;
  const view=render(live);
  view.fill();
  act(()=>{view.button().props.onPress();});
  live.accessToken='ROTATED';
  await act(async()=>{resolve(sample);await pending;});
  expect(view.saved()).toHaveLength(0);
  expect(view.notice()).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('timeout leaves unknown write outcome locked, without any retry', async () => {
  const register=jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT'));
  setClient(register);
  const view=render();
  view.fill();
  await act(async()=>{view.button().props.onPress();});
  expect(register).toHaveBeenCalledTimes(1);
  expect(String(view.notice()[0].props.children)).toMatch(/Sunucu sonucu belirsiz/);
  expect(view.button().props.disabled).toBe(true);
  view.input('sku','SKU-02');
  expect(view.button().props.disabled).toBe(true);
  expect(register).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test.each([
  [new PosApiFailure('HTTP_ERROR',404), 'servisi bu sunucuda açık değil'],
  [new PosApiFailure('HTTP_ERROR',409), 'zaten kayıtlı'],
  [new PosApiFailure('FORBIDDEN',403), 'Yetkin yok'],
] as const)('known server rejection is clear and non-financial', async (error, message) => {
  const register=jest.fn().mockRejectedValue(error);
  setClient(register);
  const view=render();
  view.fill();
  await act(async()=>{view.button().props.onPress();});
  expect(String(view.notice()[0].props.children)).toContain(message);
  expect(view.saved()).toHaveLength(0);
  expect(register).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test.each(['light','dark'] as const)('%s malformed product label cannot submit', async theme => {
  const register = jest.fn().mockResolvedValue({...sample, description: 'Şeftali 🍑'});
  setClient(register);
  const view = render(authorized(), theme);
  try {
    view.fill();
    for (const name of ['El\ud800ma', 'El\udc00ma', 'El\u0080ma']) {
      view.input('description', name);
      expect(view.button().props.disabled).toBe(true);
      await act(async () => {view.button().props.onPress();});
    }
    expect(register).not.toHaveBeenCalled();
    view.input('description', 'Şeftali 🍑');
    expect(view.button().props.disabled).toBe(false);
    await act(async () => {view.button().props.onPress();});
    expect(register).toHaveBeenCalledWith({
      accessToken:'TOKEN_A',merchantId,storeId,sku:'SKU-01',description:'Şeftali 🍑',barcode:'000123',
    });
  } finally {act(() => view.renderer.unmount());}
});
