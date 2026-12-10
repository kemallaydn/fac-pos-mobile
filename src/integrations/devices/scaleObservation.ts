import {dataRecord} from '../../domain/strictSnapshot.ts';
import {minorAmount,minorDecimal} from '../../domain/sales/exactMoney.ts';

/** Future reviewed adapter must normalize its complete vendor frame to this
 * projection. This is NOT a TEM/CAS raw protocol or a certified weight.
 */
export interface ScaleReadPort {
  readOnce(signal:AbortSignal):Promise<unknown>;
}

type Reason='UNAVAILABLE'|'TIMEOUT'|'CANCELLED'|'DISCONNECTED'|'ERROR'|'MALFORMED';
export type ScaleObservation=Readonly<{
  kind:'OBSERVED';grams:string;quantityAuthority:'NONE';retryAllowed:false;
}>|Readonly<{
  kind:'UNKNOWN';reason:Reason;quantityAuthority:'NONE';retryAllowed:false;
}>;

const unknown=(reason:Reason):ScaleObservation=>Object.freeze({
  kind:'UNKNOWN',reason,quantityAuthority:'NONE',retryAllowed:false,
});

/** Shipped default does not register a vendor SDK or perform a USB read. */
export const unavailableScalePort:ScaleReadPort=Object.freeze({
  readOnce:async()=>Object.freeze({kind:'UNAVAILABLE'}),
});

export function characterizeScaleObservation(raw:unknown):ScaleObservation {
  try {
    const shape=dataRecord(raw,['kind']);
    if(shape.kind==='UNAVAILABLE')return unknown('UNAVAILABLE');
    if(shape.kind==='DISCONNECTED')return unknown('DISCONNECTED');
    if(shape.kind==='ERROR')return unknown('ERROR');
    return unknown('MALFORMED');
  }catch{
    // A normalized reading has a separate exact shape.
  }
  try {
    const row=dataRecord(raw,['kind','unit','kilograms']);
    if(row.kind!=='READ'||row.unit!=='KG'||typeof row.kilograms!=='string'||
        row.kilograms.length>23||!/^(0|[1-9][0-9]*)(\.[0-9]{1,3})?$/.test(row.kilograms))
      return unknown('MALFORMED');
    const [whole,fraction='']=row.kilograms.split('.');
    const grams=minorDecimal(minorAmount((whole+fraction.padEnd(3,'0')).replace(/^0+(?=[0-9])/,'') ));
    if(grams==='0')return unknown('MALFORMED');
    return Object.freeze({kind:'OBSERVED',grams,quantityAuthority:'NONE',retryAllowed:false});
  }catch{return unknown('MALFORMED');}
}

/** One bounded observation, never a retry or basket/stock mutation.
 * A compliant port must release only its own subscriptions on abort.
 * Even a noncompliant port cannot keep the caller waiting or publish late data.
 */
export async function readScaleObservation(port:ScaleReadPort,
    callerSignal?:AbortSignal,timeoutMs=5000):Promise<ScaleObservation> {
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)
    return unknown('MALFORMED');
  if(callerSignal?.aborted)return unknown('CANCELLED');
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  let onCancel:()=>void=()=>{};
  try {
    const deadline=new Promise<ScaleObservation>(resolve=>{
      onCancel=()=>{resolve(unknown('CANCELLED'));controller.abort();};
      callerSignal?.addEventListener('abort',onCancel,{once:true});
      if(callerSignal?.aborted)onCancel();
      timer=setTimeout(()=>{resolve(unknown('TIMEOUT'));controller.abort();},timeoutMs);
    });
    const reading=Promise.resolve().then(async()=>{
      if(controller.signal.aborted)return unknown('CANCELLED');
      return characterizeScaleObservation(await port.readOnce(controller.signal));
    }).catch(()=>unknown('ERROR'));
    return await Promise.race([deadline,reading]);
  }finally{
    if(timer!==undefined)clearTimeout(timer);
    callerSignal?.removeEventListener('abort',onCancel);
    controller.abort();
  }
}
