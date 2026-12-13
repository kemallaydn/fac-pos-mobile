import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalCatalogResultPicker from '../src/features/catalog/InternalCatalogResultPicker';
import {getPosPalette} from '../src/design-system/posTheme';
import type {InternalProductListItem} from '../src/infrastructure/http/PosApiClient';

const apple: InternalProductListItem = {
  id: 'b09fb0c9-e7b3-4af9-b5cf-50f7e86e0d10',
  description: 'Elma', sku: 'SKU-APPLE', barcodes: ['00123'],
};
const pear: InternalProductListItem = {
  id: '8d053e76-4cb6-4077-a856-743b826b9a6f',
  description: 'Armut', sku: 'SKU-PEAR', barcodes: ['00456'],
};
const fig: InternalProductListItem = {
  id: '0d7e900d-065e-4b42-9d39-f33e6c933c31',
  description: 'İncir', sku: 'SKU-FIG', barcodes: ['00789'],
};

function render(products: readonly InternalProductListItem[] = [apple, pear, fig],
  scheme: 'light'|'dark'='light') {
  let view!: ReactTestRenderer.ReactTestRenderer;
  const element=(rows: readonly InternalProductListItem[]) => (
    <InternalCatalogResultPicker
      products={rows} palette={getPosPalette(scheme)}/>
  );
  act(() => {view = ReactTestRenderer.create(element(products));});
  const nodes=(testID:string)=>view.root.findAllByProps({testID});
  const input=()=>nodes('internal-terminal-local-filter')
    .find(x=>typeof x.props.onChangeText === 'function')!;
  const type=(s:string)=>act(()=>input().props.onChangeText(s));
  const key=(name:string)=>act(()=>input().props.onKeyPress({nativeEvent:{key:name}}));
  const button=(id:string)=>nodes('internal-terminal-local-select-'+id)
    .find(x=>typeof x.props.onPress === 'function')!;
  const rows=(id:string)=>nodes('internal-terminal-search-item-'+id);
  return {view,nodes,button,input,type,key,rows,
    update:(p:readonly InternalProductListItem[])=>act(()=>view.update(element(p))),
    close:()=>act(()=>view.unmount())};
}

test.each(['light','dark'] as const)(
  '%s local suggestions filter name, SKU, barcode and Turkish case without network', scheme => {
    const v=render(undefined,scheme);
    try {
      expect(v.rows(apple.id).length).toBeGreaterThan(0);
      expect(v.rows(pear.id).length).toBeGreaterThan(0);
      v.type('sKu-PeAr');
      expect(v.rows(pear.id).length).toBeGreaterThan(0);
      expect(v.rows(apple.id)).toHaveLength(0);
      v.type('00789');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      v.type('incir');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      expect(JSON.stringify(v.view.toJSON())).not.toMatch(
        /Ödeme onaylandı|Satış tamamlandı|Ödenecek: [0-9]/);
    } finally {v.close();}
  },
);

test('ArrowDown/Up highlight, Enter previews only explicit chosen identity', () => {
  const v=render([apple,pear]);
  try {
    v.key('Enter');
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
    v.key('ArrowDown');
    v.key('Enter');
    expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
    expect(JSON.stringify(v.view.toJSON())).toContain(apple.id);
    expect(JSON.stringify(v.view.toJSON())).toContain('Sepete eklenmedi');
    v.key('ArrowDown');
    v.key('Enter');
    const selected=v.nodes('internal-terminal-local-selection')
      .find(x=>x.props.testID === 'internal-terminal-local-selection')!;
    expect(String(selected.props.children[0].props.children)).toContain('Armut');
    v.key('Esc');
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
    v.key('ArrowUp');
    v.key('Enter');
    const again=v.nodes('internal-terminal-local-selection')[0];
    expect(String(again.props.children[0].props.children)).toContain('Armut');
  } finally {v.close();}
});

test('touch selection and local filter changes clear old preview', () => {
  const v=render();
  try {
    act(()=>v.button(pear.id).props.onPress());
    expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
    v.type('SKU-APPLE');
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
    expect(v.rows(pear.id)).toHaveLength(0);
    act(()=>v.button(apple.id).props.onPress());
    expect(JSON.stringify(v.view.toJSON())).toContain('Sepete eklenmedi');
    v.type('abc-nonexistent');
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
    expect(v.nodes('internal-terminal-local-empty').length).toBeGreaterThan(0);
  } finally {v.close();}
});

test('retained old touch/Enter callbacks cannot select after local filter epoch', () => {
  const v=render([apple,pear]);
  try {
    const old=v.button(apple.id).props.onPress as ()=>void;
    const oldKey=v.input().props.onKeyPress as (event:unknown)=>void;
    v.type('Armut');
    act(()=>{old();oldKey({nativeEvent:{key:'Enter'}});});
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
    expect(v.rows(apple.id)).toHaveLength(0);
    act(()=>v.button(pear.id).props.onPress());
    expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
  } finally {v.close();}
});

test('invalid control input is ignored, empty match cannot confirm selection', () => {
  const v=render();
  try {
    v.type('Elma');
    v.type('foo\nbar');
    expect(v.input().props.value).toBe('Elma');
    v.type('not-there');
    v.key('ArrowDown');
    v.key('Enter');
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
  } finally {v.close();}
});

test('list replacement does not expose absent previously selected identity', () => {
  const v=render([apple,pear]);
  try {
    act(()=>v.button(apple.id).props.onPress());
    v.update([pear]);
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
    expect(v.rows(apple.id)).toHaveLength(0);
  } finally {v.close();}
});

test.each(['light', 'dark'] as const)(
  '%s new product rows revoke same-ID selection and captured native callbacks', scheme => {
    const first = [apple, pear];
    const v = render(first, scheme);
    const selectedLabel = () => {
      const panel = v.nodes('internal-terminal-local-selection')
        .find(x => x.props.testID === 'internal-terminal-local-selection')!;
      return (panel.props.children[0].props.children as string[]).join('');
    };
    try {
      v.key('ArrowDown');
      v.key('Enter');
      expect(selectedLabel()).toBe('Yalnız kimlik önizlemesi: Elma');
      const oldTouch = v.button(apple.id).props.onPress as () => void;
      const oldEnter = v.input().props.onSubmitEditing as () => void;
      const oldMove = v.input().props.onKeyPress as
        (event: {nativeEvent: {key: string}}) => void;

      // The same UUID can have refreshed descriptive fields; existing selection
      // must never silently rebind to the new row without an explicit action.
      v.update([{...apple, description: 'Güncel Elma'}, pear]);
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      v.key('Enter');
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      act(() => {
        oldTouch();
        oldMove({nativeEvent: {key: 'ArrowDown'}});
        oldEnter();
      });
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      v.key('Enter');
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);

      // A newly captured keyboard action can still select only new visible rows.
      v.key('ArrowDown');
      v.key('Enter');
      expect(selectedLabel()).toBe('Yalnız kimlik önizlemesi: Güncel Elma');

      // Restoring the old array identity (A->B->A) does not resurrect A's
      // original selection or its previously captured touch/Enter handlers.
      v.update(first);
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      act(() => {oldTouch(); oldEnter();});
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      v.key('ArrowDown');
      v.key('Enter');
      expect(selectedLabel()).toBe('Yalnız kimlik önizlemesi: Elma');
    } finally {v.close();}
  },
);

test.each(['light','dark'] as const)(
  '%s multiple aliases stay compact until selected and exact matching barcode is visible first',
  scheme => {
    const aliases=Array.from({length:200},(_,i)=>'00'+String(i).padStart(4,'0'));
    const product={...apple,barcodes:aliases};
    const v=render([product,pear],scheme);
    const count=()=>String(v.nodes('internal-terminal-alias-count')[0].props.children);
    const more=()=>v.nodes('internal-terminal-alias-more')
      .find(n=>typeof n.props.onPress==='function')!;
    try{
      expect(JSON.stringify(v.view.toJSON())).toContain('200 barkod');
      expect(JSON.stringify(v.view.toJSON())).not.toContain(aliases[199]);
      expect(v.nodes('internal-terminal-alias-preview')).toHaveLength(0);
      v.type(aliases[199]);
      expect(JSON.stringify(v.view.toJSON())).toContain(aliases[199]);
      act(()=>v.button(product.id).props.onPress());
      expect(count()).toBe('Barkodlar: 20 / 200');
      const matched=v.nodes('internal-terminal-alias-'+aliases[199])[0];
      expect(matched.props.children).toBe(aliases[199]);
      expect(matched.props.selectable).toBe(true);
      expect(v.nodes('internal-terminal-alias-'+aliases[198])).toHaveLength(0);
      const firstMore=more().props.onPress;
      act(()=>{firstMore();firstMore();});
      expect(count()).toBe('Barkodlar: 40 / 200');
      for(let step=0;step<8;step++)act(()=>more().props.onPress());
      expect(count()).toBe('Barkodlar: 200 / 200');
      expect(v.nodes('internal-terminal-alias-more')).toHaveLength(0);
      expect(v.nodes('internal-terminal-alias-'+aliases[198]).length).toBeGreaterThan(0);
      v.type('');
      expect(v.nodes('internal-terminal-alias-preview')).toHaveLength(0);
      act(()=>v.button(product.id).props.onPress());
      expect(count()).toBe('Barkodlar: 20 / 200');
      act(()=>v.button(pear.id).props.onPress());
      expect(count()).toBe('Barkodlar: 1 / 1');
      expect(v.nodes('internal-terminal-alias-'+aliases[0])).toHaveLength(0);
      act(()=>v.button(product.id).props.onPress());
      expect(count()).toBe('Barkodlar: 20 / 200');
      v.update([{...product,barcodes:['00077']},pear]);
      expect(v.nodes('internal-terminal-alias-preview')).toHaveLength(0);
      act(()=>v.button(product.id).props.onPress());
      expect(count()).toBe('Barkodlar: 1 / 1');
      expect(v.nodes('internal-terminal-alias-00077').length).toBeGreaterThan(0);
      expect(v.nodes('internal-terminal-alias-'+aliases[0])).toHaveLength(0);
    }finally{v.close();}
  },
);

test.each(['light', 'dark'] as const)(
  '%s duplicate local text events do not retire current selection actions', scheme => {
    const v = render([apple, pear], scheme);
    try {
      v.type('');
      act(() => v.button(apple.id).props.onPress());
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
      v.type('');
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
      v.type('Armut');
      v.type('Armut');
      act(() => v.button(pear.id).props.onPress());
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
    } finally {v.close();}
  },
);

test.each(['light', 'dark'] as const)(
  '%s batched local text round trip restores current actions without dropping rapid input', scheme => {
    const v = render([apple, pear], scheme);
    try {
      const edit = v.input().props.onChangeText as (value: string) => void;
      const oldSelect = v.button(apple.id).props.onPress as () => void;
      act(() => {edit('Armut'); edit('');});
      expect(v.input().props.value).toBe('');
      act(() => oldSelect());
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      act(() => v.button(apple.id).props.onPress());
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);

      const nextEdit = v.input().props.onChangeText as (value: string) => void;
      act(() => {nextEdit('A'); nextEdit('Ar'); nextEdit('Armut');});
      expect(v.input().props.value).toBe('Armut');
      expect(v.rows(apple.id)).toHaveLength(0);
      expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
      v.key('ArrowDown');
      v.key('Enter');
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
    } finally {v.close();}
  },
);

test.each(['light', 'dark'] as const)(
  '%s obsolete native text callbacks cannot alter a replaced result set', scheme => {
    const original = [apple, pear];
    const v = render(original, scheme);
    try {
      const oldEdit = v.input().props.onChangeText as (value: string) => void;
      v.update([{...apple, description: 'Güncel Elma'}, pear]);
      act(() => oldEdit('Armut'));
      expect(v.input().props.value).toBe('');
      expect(v.rows(apple.id).length).toBeGreaterThan(0);
      v.update(original);
      act(() => oldEdit('Armut'));
      expect(v.input().props.value).toBe('');
      v.type('Armut');
      expect(v.input().props.value).toBe('Armut');
      expect(v.rows(apple.id)).toHaveLength(0);
      act(() => v.button(pear.id).props.onPress());
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
    } finally {v.close();}
  },
);


test.each(['light', 'dark'] as const)(
  '%s batched keyboard navigation uses live focus and Escape cancels immediate Enter', scheme => {
    const v = render([apple, pear, fig], scheme);
    const selected = () => {
      const panel = v.nodes('internal-terminal-local-selection')[0];
      return panel ? panel.props.children[0].props.children.join('') : null;
    };
    const batch = (...keys: string[]) => {
      const key = v.input().props.onKeyPress;
      act(() => keys.forEach(name => key({nativeEvent:{key:name}})));
    };
    try {
      batch('ArrowDown', 'ArrowDown', 'Enter');
      expect(selected()).toBe('Yalnız kimlik önizlemesi: Armut');
      batch('ArrowDown', 'ArrowDown', 'Enter');
      expect(selected()).toBe('Yalnız kimlik önizlemesi: Elma');
      batch('ArrowUp', 'Enter');
      expect(selected()).toBe('Yalnız kimlik önizlemesi: İncir');
      batch('Escape', 'Enter');
      expect(selected()).toBeNull();
      batch('ArrowUp', 'ArrowUp', 'Enter');
      expect(selected()).toBe('Yalnız kimlik önizlemesi: Armut');
      const oldKey = v.input().props.onKeyPress;
      v.type('Elma');
      act(() => {oldKey({nativeEvent:{key:'ArrowDown'}});oldKey({nativeEvent:{key:'Enter'}});});
      expect(selected()).toBeNull();
      batch('ArrowDown', 'Enter');
      expect(selected()).toBe('Yalnız kimlik önizlemesi: Elma');
    } finally {v.close();}
  },
);
test('batched touch selection and keyboard move preview the new cursor only', () => {
  const v = render([apple, pear, fig]);
  try {
    const key = v.input().props.onKeyPress;
    const submit = v.input().props.onSubmitEditing;
    act(() => {
      v.button(pear.id).props.onPress();
      key({nativeEvent:{key:'ArrowDown'}});
      submit();
    });
    expect(v.nodes('internal-terminal-local-selection')[0].props.children[0]
      .props.children.join('')).toBe('Yalnız kimlik önizlemesi: İncir');
    const oldKey = v.input().props.onKeyPress;
    v.update([apple, pear]);
    act(() => {oldKey({nativeEvent:{key:'Enter'}});});
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
  } finally {v.close();}
});


test.each(['light','dark'] as const)(
  '%s local identity filter distinguishes Turkish names from ASCII identifiers', scheme => {
    const coded = {...fig,barcodes:['00001','ID-007','id-007','ALT-I']};
    const spinach = {...pear,description:'Ispanak',sku:'SKU-LEAF'};
    const v = render([apple,spinach,coded],scheme);
    const count = () => v.nodes('internal-terminal-local-count')[0].props.children;
    try {
      expect(count()).toBe('3 / 3 yüklenen ürün');
      v.type('sku-fig');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      expect(count()).toBe('1 / 3 yüklenen ürün');
      v.type('incir');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      v.type('ıspanak');
      expect(v.rows(pear.id).length).toBeGreaterThan(0);
      v.type('id-007');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      act(()=>v.button(fig.id).props.onPress());
      expect(v.nodes('internal-terminal-alias-id-007').length).toBeGreaterThan(0);
      const snapshot = JSON.stringify(v.view.toJSON());
      expect(snapshot).toContain('SKU-FIG · id-007');
      v.type('alt-i');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      expect(JSON.stringify(v.view.toJSON())).toContain('SKU-FIG · ALT-I');
      v.type('00001');
      expect(v.rows(fig.id).length).toBeGreaterThan(0);
      expect(JSON.stringify(v.view.toJSON())).toContain('SKU-FIG · 00001');
      v.type('%');
      expect(count()).toBe('0 / 3 yüklenen ürün');
      expect(v.nodes('internal-terminal-local-empty').length).toBeGreaterThan(0);
      v.type('');
      expect(count()).toBe('3 / 3 yüklenen ürün');
    } finally {v.close();}
  },
);

test('malformed UTF-16 and C1 local edits preserve current valid selection and text', () => {
  const v=render();
  try {
    v.type('incir');
    act(()=>v.button(fig.id).props.onPress());
    for (const invalid of ['bad\u0080','bad\u009f','bad\ud800','\udc00','x'.repeat(65)]) {
      v.type(invalid);
      expect(v.input().props.value).toBe('incir');
      expect(v.nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
    }
    v.type('Elma');
    expect(v.rows(apple.id).length).toBeGreaterThan(0);
    expect(v.nodes('internal-terminal-local-selection')).toHaveLength(0);
  } finally {v.close();}
});


test.each(['light','dark'] as const)(
  '%s explicit local navigation and keyboard share the current preview cursor', scheme => {
    const v=render([apple,pear,fig],scheme);
    const prefix='internal-terminal-local-';
    const button=(name:string)=>v.nodes(prefix+name).find(x=>typeof x.props.onPress==='function')!;
    const position=()=>v.nodes(prefix+'focus-position')[0].props.children;
    const preview=()=>v.nodes(prefix+'selection')[0]?.props.children[0].props.children.join('');
    try {
      expect(button('preview-focused').props.disabled).toBe(true);
      const disabledPreview=button('preview-focused').props.onPress;
      act(()=>button('next').props.onPress());
      expect(position()).toBe('1 / 3 · Elma');
      expect(preview()).toBeUndefined();
      const oldPreview=button('preview-focused').props.onPress;
      act(()=>button('next').props.onPress());
      expect(position()).toBe('2 / 3 · Armut');
      act(()=>{disabledPreview();oldPreview();});
      expect(preview()).toBeUndefined();
      act(()=>button('preview-focused').props.onPress());
      expect(preview()).toBe('Yalnız kimlik önizlemesi: Armut');
      v.key('ArrowDown');
      expect(position()).toBe('3 / 3 · İncir');
      expect(preview()).toBeUndefined();
      act(()=>button('next').props.onPress());
      expect(position()).toBe('1 / 3 · Elma');
      act(()=>button('previous').props.onPress());
      expect(position()).toBe('3 / 3 · İncir');
      v.key('Enter');
      expect(preview()).toBe('Yalnız kimlik önizlemesi: İncir');
    } finally {v.close();}
  },
);

test('obsolete local navigation and preview cannot act on a replaced or empty result set',()=>{
  const v=render([apple,pear]);
  const prefix='internal-terminal-local-';
  const button=(name:string)=>v.nodes(prefix+name).find(x=>typeof x.props.onPress==='function')!;
  try {
    act(()=>button('next').props.onPress());
    const staleNext=button('next').props.onPress;
    const stalePreview=button('preview-focused').props.onPress;
    v.update([pear]);
    act(()=>{staleNext();stalePreview();});
    expect(v.nodes(prefix+'focus-position')[0].props.children).toBe('Gezinilecek ürün seçilmedi.');
    expect(button('preview-focused').props.disabled).toBe(true);
    expect(v.nodes(prefix+'selection')).toHaveLength(0);
    act(()=>button('next').props.onPress());
    expect(v.nodes(prefix+'focus-position')[0].props.children).toBe('1 / 1 · Armut');
    act(()=>button('preview-focused').props.onPress());
    expect(v.nodes(prefix+'selection').length).toBeGreaterThan(0);
    v.type('not-found');
    expect(v.nodes(prefix+'next')).toHaveLength(0);
    expect(v.nodes(prefix+'preview-focused')).toHaveLength(0);
    expect(v.nodes(prefix+'selection')).toHaveLength(0);
    act(()=>{staleNext();stalePreview();});
    expect(v.nodes(prefix+'selection')).toHaveLength(0);
  } finally {v.close();}
});
