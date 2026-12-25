/** Synthetic local rehearsal only. Not an authoritative quote or fiscal policy. */
export type DemoUnit = 'COUNT' | 'GRAM';
export type DemoProduct=Readonly<{id:string;name:string;unit:DemoUnit;netMinor:number;taxBps:number}>;
export type DemoLine=Readonly<{product:DemoProduct;quantity:number}>;
export type DemoQuoteLine=Readonly<{name:string;quantity:number;unit:DemoUnit;net:number;discount:number;tax:number;total:number}>;
export const DEMO_PRODUCTS:readonly DemoProduct[]=[
  {id:'DEMO-BREAD',name:'Örnek ekmek',unit:'COUNT',netMinor:1500,taxBps:100},
  {id:'DEMO-APPLE',name:'Örnek elma',unit:'GRAM',netMinor:4800,taxBps:100},
  {id:'DEMO-SOAP',name:'Örnek sabun',unit:'COUNT',netMinor:6000,taxBps:2000},
];
const int=(n:number,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const rounded=(n:number,d:number)=>Math.floor((n+Math.floor(d/2))/d);
export function parseDemoInteger(raw:string,max:number):number|null {
  if(!/^[0-9]{1,8}$/.test(raw))return null;
  const n=Number(raw);return int(n,0,max)?n:null;
}
export function parseDemoMinor(raw:string):number|null {
  if(!/^[0-9]{1,7}(?:[.,][0-9]{1,2})?$/.test(raw))return null;
  const [whole,frac='']=raw.replace(',','.').split('.');
  const n=Number(whole)*100+Number(frac.padEnd(2,'0'));
  return int(n,0,999999999)?n:null;
}
export function formatDemoMinor(n:number):string {
  return Math.floor(n/100)+','+String(n%100).padStart(2,'0')+' TL';
}
export function makeDemoQuote(lines:readonly DemoLine[],discountBps:number,taxOverrideBps:number|null) {
  if(!int(discountBps,0,10000)||taxOverrideBps!==null&&!int(taxOverrideBps,0,10000)||lines.length===0||lines.length>80)return null;
  const ids=new Set<string>();
  const items:DemoQuoteLine[]=[];
  for(const line of lines){
    const p=line.product;
    if(!p.id.startsWith('DEMO-')||ids.has(p.id)||!int(p.netMinor,0,1000000)||!int(p.taxBps,0,10000)||
      (p.unit!=='COUNT'&&p.unit!=='GRAM')||!int(line.quantity,1,p.unit==='COUNT'?999:99999))return null;
    ids.add(p.id);
    const net=rounded(p.netMinor*line.quantity,p.unit==='GRAM'?1000:1);
    const discount=rounded(net*discountBps,10000);
    const tax=rounded((net-discount)*(taxOverrideBps??p.taxBps),10000);
    items.push({name:p.name,unit:p.unit,quantity:line.quantity,net,discount,tax,total:net-discount+tax});
  }
  const sums=items.reduce((a,l)=>({net:a.net+l.net,discount:a.discount+l.discount,tax:a.tax+l.tax,total:a.total+l.total}),{net:0,discount:0,tax:0,total:0});
  return {...sums,items};
}
export function allocateDemoTender(total:number,card:number,cashReceived:number){
  if(!int(total,1,999999999)||!int(card,0,total)||!int(cashReceived,0,999999999))return null;
  const cashApplied=total-card;
  if(cashReceived<cashApplied||cashApplied===0&&cashReceived!==0)return null;
  return {card,cashApplied,cashReceived,change:cashReceived-cashApplied};
}
