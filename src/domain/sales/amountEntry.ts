import {currencyUnit,minorAmount,minorDecimal,type CurrencyUnit} from './exactMoney.ts';

export type AmountKey='0'|'1'|'2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'00'|'000'|'.'|'CLEAR'|'BACKSPACE';

export function formatEntryMinor(unit:CurrencyUnit,minor:string):string {
  const scale=currencyUnit(unit).minorDigits;
  const digits=minorDecimal(minorAmount(minor)).padStart(scale+1,'0');
  return scale===0?digits:digits.slice(0,-scale)+'.'+digits.slice(-scale);
}

/** Explicit caller-supplied currency policy; never truncate or round an entry. */
export function parseEntryMinor(unit:CurrencyUnit,draft:unknown):string {
  const scale=currencyUnit(unit).minorDigits;
  if(typeof draft!=='string'||draft.length>21||!/^(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(draft))
    throw new Error('Invalid amount entry');
  const [whole,fraction='']=draft.split('.');
  if(fraction.length>scale)throw new Error('Invalid fraction scale');
  const minor=(whole+fraction.padEnd(scale,'0')).replace(/^0+(?=[0-9])/,'');
  return minorDecimal(minorAmount(minor));
}

/** Refuse overflow and excess scale atomically, including multi-zero keys. */
export function applyAmountKey(unit:CurrencyUnit,draft:string,key:AmountKey):string {
  const scale=currencyUnit(unit).minorDigits;
  if(key==='CLEAR')return '';
  if(key==='BACKSPACE')return draft.slice(0,-1);
  if(key==='.')return scale>0&&!draft.includes('.')?(draft||'0')+'.':draft;
  if(!/^(?:[0-9]|00|000)$/.test(key))return draft;
  const next=(draft+key).replace(/^0+(?=[0-9])/,'');
  try {parseEntryMinor(unit,next);return next;}catch{return draft;}
}

export function positiveEntryMinor(unit:CurrencyUnit,draft:string):string|null {
  try {const minor=parseEntryMinor(unit,draft);return minor==='0'?null:minor;}catch{return null;}
}
