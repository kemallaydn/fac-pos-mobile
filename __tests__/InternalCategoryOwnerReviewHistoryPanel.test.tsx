import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCategoryOwnerReviewHistoryPanel from
  '../src/features/catalog/InternalCategoryOwnerReviewHistoryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalCategoryReviewEvidence,
  type InternalUnverifiedCategory,
} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='934264a5-dc50-40d1-98f0-6d06aa246f1b';
const storeId='cc4b5231-5f62-44ea-903d-d1467adf5d35';
const siblingStore='5642e806-7713-4f49-ad84-1d0fe41a73b5';
const categoryId='0b1a58e2-af24-49ef-b802-aa35ece0301e';
const userId='1d621c68-eeb2-4e99-ae4c-9ea0f4967877';
const requestId='6c6af173-bb37-4fc2-8b7a-d268d7099ba2';
const category:InternalUnverifiedCategory={
  id:categoryId,merchantId,originStoreId:siblingStore,
  code:'FOOD',displayName:'Gıda',status:'PROPOSED_UNVERIFIED',
};
const review:InternalCategoryReviewEvidence={
  requestId,merchantId,storeId:siblingStore,categoryId,version:'2',
  decision:'READY_FOR_FURTHER_VERIFICATION',status:'REVIEW_ONLY_UNVERIFIED',
  recordedAt:'2026-12-08T12:00:00Z',
};
const page=(reviews:readonly InternalCategoryReviewEvidence[],n=0,hasNext=false)=>({
  merchantId,storeId,categoryId,categoryStatus:'PROPOSED_UNVERIFIED' as const,
  page:n,limit:20,hasNext,reviews,
});
function session(role:'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR'='OWNER'):
    PosSessionSnapshot {
  return {accessToken:'TOKEN_A',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
    user:{id:userId,displayName:'Yönetici'},
    context:{userId,merchants:[{id:merchantId,name:'Market',role,
      stores:[{id:storeId,name:'Merkez',code:'01'}]}]}};
}
function client(read:jest.Mock){
  jest.mocked(createPosApiClient).mockReturnValue({
    listInternalCategoryOwnerReviews:read,
  } as unknown as ReturnType<typeof createPosApiClient>);
}
function render(initial:PosSessionSnapshot=session(),
    scheme:'light'|'dark'='light') {
  let tree!:ReactTestRenderer.ReactTestRenderer;
  const element=(s:PosSessionSnapshot,selected=category,store=storeId,
      origin='https://pos.example.test')=>(
    <InternalCategoryOwnerReviewHistoryPanel palette={getPosPalette(scheme)}
      baseUrl={origin} session={s} merchantId={merchantId}
      storeId={store} category={selected}/>
  );
  act(()=>{tree=ReactTestRenderer.create(element(initial));});
  const nodes=(id:string)=>tree.root.findAllByProps({testID:id});
  const button=(id:string)=>nodes(id)
    .find(x=>typeof x.props.onPress==='function')!;
  const refresh=async()=>{await act(async()=>{
    button('internal-category-review-history-refresh').props.onPress();
  });};
  return {tree,nodes,button,refresh,
    update:(s:PosSessionSnapshot,selected=category,store=storeId,
      origin='https://pos.example.test')=>
      act(()=>tree.update(element(s,selected,store,origin))),
    close:()=>act(()=>tree.unmount())};
}

test.each(['light','dark'] as const)(
  '%s manually loads only onaysiz review history with no financial operations',
  async scheme=>{
    const read=jest.fn().mockResolvedValue(page([review]));client(read);
    const view=render(session('MANAGER'),scheme);
    try {
      expect(view.nodes('internal-category-review-history-panel').length)
        .toBeGreaterThan(0);
      expect(read).not.toHaveBeenCalled();
      await view.refresh();
      expect(read).toHaveBeenCalledTimes(1);
      expect(read).toHaveBeenCalledWith({
        accessToken:'TOKEN_A',merchantId,storeId,categoryId,page:0,limit:20,
      });
      expect(view.nodes('internal-category-review-history-item-'+requestId).length)
        .toBeGreaterThan(0);
      const txt=JSON.stringify(view.tree.toJSON());
      expect(txt).toContain('ONAYSIZ');
      expect(txt).toContain('EK DOĞRULAMA GEREKLİ');
      expect(txt).not.toMatch(/Ödeme tamamlandı|Satış yapıldı|Fiyat: [0-9]/);
    }finally{view.close();}
  });

test('role, foreign store, invalid category and expired token prohibit history network',()=>{
  const read=jest.fn();client(read);const view=render();
  try {
    view.update(session('CASHIER'));
    expect(view.nodes('internal-category-review-history-panel')).toHaveLength(0);
    view.update(session('AUDITOR'));
    expect(view.nodes('internal-category-review-history-panel')).toHaveLength(0);
    view.update(session(),category,siblingStore);
    expect(view.nodes('internal-category-review-history-panel')).toHaveLength(0);
    view.update(session(),{...category,merchantId:storeId});
    expect(view.nodes('internal-category-review-history-panel')).toHaveLength(0);
    view.update(session(),{...category,status:'APPROVED' as 'PROPOSED_UNVERIFIED'});
    expect(view.nodes('internal-category-review-history-panel')).toHaveLength(0);
    view.update({...session(),accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
    expect(view.nodes('internal-category-review-history-panel')).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
  }finally{view.close();}
});

test('duplicate press and A->B->A old request do not restore an unverified review',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const original=session();const view=render(original);
  try {
    const old=view.button('internal-category-review-history-refresh')
      .props.onPress as()=>void;
    act(()=>{old();old();old();});
    expect(read).toHaveBeenCalledTimes(1);
    view.update({...original,accessToken:'TOKEN_B'});
    view.update(original);
    await act(async()=>{finish(page([review]));await pending;});
    expect(view.nodes('internal-category-review-history-item-'+requestId)).toHaveLength(0);
    act(()=>{old();});
    expect(read).toHaveBeenCalledTimes(1);
  }finally{view.close();}
});

test('category and API origin change invalidates pending result',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const view=render();
  try {
    act(()=>view.button('internal-category-review-history-refresh').props.onPress());
    view.update(session(),
      {...category,id:'1965a3c3-976b-4bb8-9393-55a277945841'},
      storeId,'https://another.example.test');
    await act(async()=>{finish(page([review]));await pending;});
    expect(view.nodes('internal-category-review-history-item-'+requestId)).toHaveLength(0);
  }finally{view.close();}
});

test('401/403/offline/404 and invalid category response erase prior history',async()=>{
  const read=jest.fn()
    .mockResolvedValueOnce(page([review]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403))
    .mockResolvedValueOnce(page([review]))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR',404))
    .mockResolvedValueOnce(page([review]))
    .mockRejectedValueOnce(new PosApiFailure('NETWORK_UNAVAILABLE'))
    .mockResolvedValueOnce({...page([review]),categoryId:storeId});
  client(read);const view=render();
  try {
    for(let i=0;i<3;i++){
      await view.refresh();
      expect(view.nodes('internal-category-review-history-item-'+requestId).length)
        .toBeGreaterThan(0);
      await view.refresh();
      expect(view.nodes('internal-category-review-history-item-'+requestId))
        .toHaveLength(0);
      expect(view.nodes('internal-category-review-history-notice').length)
        .toBeGreaterThan(0);
    }
    await view.refresh();
    expect(view.nodes('internal-category-review-history-item-'+requestId))
      .toHaveLength(0);
    expect(JSON.stringify(view.tree.toJSON())).toContain('doğrulanamadı');
  }finally{view.close();}
});

test('version gap/duplicate across paged history clears all unverified observations',async()=>{
  const make=(v:number):InternalCategoryReviewEvidence=>({
    ...review,version:String(v),
    requestId:v.toString(16).padStart(8,'0')+'-0000-4000-8000-000000000001',
  });
  const first=Array.from({length:20},(_,i)=>make(41-i));
  const read=jest.fn()
    .mockResolvedValueOnce(page(first,0,true))
    .mockResolvedValueOnce(page([make(20)],1,false));
  client(read);const view=render();
  try {
    await view.refresh();
    expect(view.nodes('internal-category-review-history-more').length)
      .toBeGreaterThan(0);
    await act(async()=>{view.button('internal-category-review-history-more').props.onPress();});
    expect(read).toHaveBeenCalledTimes(2);
    expect(view.nodes('internal-category-review-history-item-'+first[0].requestId))
      .toHaveLength(0);
    expect(JSON.stringify(view.tree.toJSON())).toContain('doğrulanamadı');
  }finally{view.close();}
});

test('unmount during deferred GET never leaks old owner history',async()=>{
  let finish!:(value:ReturnType<typeof page>)=>void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{finish=r;});
  const read=jest.fn().mockReturnValue(pending);client(read);
  const view=render();
  act(()=>{view.button('internal-category-review-history-refresh').props.onPress();});
  view.close();
  await act(async()=>{finish(page([review]));await pending;});
  expect(read).toHaveBeenCalledTimes(1);
});
