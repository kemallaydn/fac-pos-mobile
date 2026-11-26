import {canonicalUuid,currencyUnit,minorAmount,minorDecimal,type CurrencyUnit} from '../sales/exactMoney.ts';

export type QuoteScope=Readonly<{merchantId:string;storeId:string;terminalId:string;actorId:string}>;
/** Structural reference only: a digest/UUID cannot prove the stored canonical document. */
export type OriginalSaleBinding=Readonly<{
  saleId:string;quoteId:string;quoteSha256:string;scope:QuoteScope;currency:CurrencyUnit;grossMinor:string;
}>;
export type ArchivedAmounts=Readonly<{netMinor:string;taxMinor:string;grossMinor:string}>;
export function financialConflict():never{throw new Error('Invalid financial projection or transition');}
export function projectionRecord(value:unknown,keys:readonly string[]):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||
      !keys.every(key=>Object.prototype.hasOwnProperty.call(value,key)))return financialConflict();
  return value as Record<string,unknown>;
}
export function strictBoolean(value:unknown):boolean{
  if(typeof value!=='boolean')return financialConflict();
  return value;
}
export function decodeOriginalSaleBinding(value:unknown):OriginalSaleBinding{
  const row=projectionRecord(value,['saleId','quoteId','quoteSha256','scope','currency','grossMinor']);
  const scope=projectionRecord(row.scope,['merchantId','storeId','terminalId','actorId']);
  if(typeof row.quoteSha256!=='string'||!(/^[0-9a-f]{64}$/).test(row.quoteSha256)||minorAmount(row.grossMinor)===0n)
    return financialConflict();
  return Object.freeze({saleId:canonicalUuid(row.saleId),quoteId:canonicalUuid(row.quoteId),quoteSha256:row.quoteSha256,
    scope:Object.freeze({merchantId:canonicalUuid(scope.merchantId),storeId:canonicalUuid(scope.storeId),
      terminalId:canonicalUuid(scope.terminalId),actorId:canonicalUuid(scope.actorId)}),
    currency:currencyUnit(row.currency),grossMinor:minorDecimal(minorAmount(row.grossMinor))});
}
export function sameOriginalSaleBinding(a:OriginalSaleBinding,b:OriginalSaleBinding):boolean{
  return JSON.stringify(decodeOriginalSaleBinding(a))===JSON.stringify(decodeOriginalSaleBinding(b));
}
/** Validate archived component conservation, never calculate or redistribute tax. */
export function decodeArchivedAmounts(value:unknown):ArchivedAmounts{
  const row=projectionRecord(value,['netMinor','taxMinor','grossMinor']);
  const net=minorAmount(row.netMinor),tax=minorAmount(row.taxMinor),gross=minorAmount(row.grossMinor);
  if(net+tax!==gross)return financialConflict();
  return Object.freeze({netMinor:minorDecimal(net),taxMinor:minorDecimal(tax),grossMinor:minorDecimal(gross)});
}
