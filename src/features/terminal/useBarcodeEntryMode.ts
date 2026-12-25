import {useEffect,useRef,useState,type RefObject} from 'react';

export type BarcodeEntryMode='MANUAL'|'SCANNER';
type Selection=Readonly<{scope:object;terminalId:string;mode:BarcodeEntryMode}>;
type Input=Readonly<{focus():void;blur():void}>;

/** Presentation mode only. A toggle neither reads a barcode nor grants terminal authority. */
export function useBarcodeEntryMode({scope,terminalId,enabled,isAuthorized,inputRef,onChanged}:Readonly<{
  scope:object;terminalId:string;enabled:boolean;isAuthorized():boolean;
  inputRef:RefObject<Input|null>;onChanged():void;
}>) {
  const bound=useRef({scope,terminalId});
  if(bound.current.scope!==scope||bound.current.terminalId!==terminalId)bound.current={scope,terminalId};
  const identity=bound.current;
  const [selection,setSelection]=useState<Selection|null>(null);
  const selectionRef=useRef(selection);
  const committed=useRef<Selection|null>(null);
  const live=useRef({enabled,isAuthorized});live.current={enabled,isAuthorized};
  const mode=selection?.scope===identity?selection.mode:'MANUAL';
  const current=()=>bound.current===identity&&selectionRef.current===selection;
  function toggle(){
    if(!enabled||!current()||!isAuthorized())return;
    const next:Selection={scope:identity,terminalId,mode:mode==='MANUAL'?'SCANNER':'MANUAL'};
    selectionRef.current=next;onChanged();setSelection(next);
  }
  useEffect(()=>{
    if(!selection||selection.scope!==identity||committed.current===selection||
        selectionRef.current!==selection||!live.current.enabled||!live.current.isAuthorized())return;
    committed.current=selection;
    // Apply after the TextInput prop commits; blur/focus is a local request,
    // never a claim about scanner hardware or actual OS keyboard availability.
    inputRef.current?.blur?.();inputRef.current?.focus?.();
  },[selection,identity,inputRef]);
  return {mode,toggle,current};
}
