import {useRef,useState} from 'react';
import {appendLookupSample,summarizeLookupSamples} from './catalogLookupDurationModel';
type Epoch=Readonly<{scope:object;terminalId:string}>;
/** Scope identity is an ephemeral UI fence only; sample rows contain numbers. */
export function useLookupTimingSummary(scope:object,terminalId:string){
 const epoch=useRef<Epoch>({scope,terminalId});
 if(epoch.current.scope!==scope||epoch.current.terminalId!==terminalId)epoch.current={scope,terminalId};
 const current=epoch.current;
 const [stored,setStored]=useState<Readonly<{epoch:Epoch;samples:readonly number[]}>|null>(null);
 const clear=()=>{
   if(epoch.current===current){epoch.current={scope,terminalId};setStored(null);}
 };
 const record=(duration:number|null)=>{
   if(epoch.current!==current||duration===null)return;
   setStored(old=>{
     if(epoch.current!==current)return old;
     const previous=old?.epoch===current?old.samples:[];
     const samples=appendLookupSample(previous,duration);
     return {epoch:current,samples};
   });
 };
 return {record,clear,summary:stored?.epoch===current?summarizeLookupSamples(stored.samples):null};
}
