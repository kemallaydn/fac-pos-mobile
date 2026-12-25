/** Deliberately fictitious examples only: no real customer field is admitted. */
export const DEMO_DISTRICTS={A:['A1','A2'],B:['B1']} as const;
export type DemoProvince=keyof typeof DEMO_DISTRICTS;
export type DemoCustomer=Readonly<{name:string;email:string;phone:string;identity:string;province:DemoProvince|'';district:string;address:string}>;
export const EMPTY_DEMO_CUSTOMER:DemoCustomer={name:'',email:'',phone:'',identity:'',province:'',district:'',address:''};
export const EXAMPLE_DEMO_CUSTOMER:DemoCustomer={name:'Örnek Çağrı',email:'ornek@example.invalid',phone:'0000000000',identity:'DEMO-001',province:'A',district:'A1',address:'Örnek adres'};
export function selectDemoProvince(customer:DemoCustomer,province:DemoProvince):DemoCustomer {
  return customer.province===province?customer:{...customer,province,district:''};
}
export function validateDemoCustomer(customer:DemoCustomer):Partial<Record<keyof DemoCustomer,string>> {
  const errors:Partial<Record<keyof DemoCustomer,string>>={};
  if(!/^Örnek [\p{L} ]{1,50}$/u.test(customer.name))errors.name='Örnek ile başlayan sentetik ad gir.';
  if(!/^[A-Za-z0-9._+-]{1,40}@example\.invalid$/.test(customer.email))errors.email='Yalnız example.invalid örneği kullan.';
  if(!/^000[0-9]{7}$/.test(customer.phone))errors.phone='Yalnız 000 ile başlayan 10 haneli örnek numara.';
  if(!/^DEMO-[0-9]{3}$/.test(customer.identity))errors.identity='DEMO-001 biçiminde örnek kod gir.';
  if(customer.province!=='A'&&customer.province!=='B')errors.province='Örnek il seç.';
  if(!customer.province||!((DEMO_DISTRICTS[customer.province]??[]) as readonly string[]).includes(customer.district))errors.district='İle bağlı örnek ilçe seç.';
  if(customer.address!==''&&!/^Örnek [\p{L}\p{N} ,.-]{1,100}$/u.test(customer.address))errors.address='Yalnız Örnek ile başlayan adres.';
  return errors;
}
