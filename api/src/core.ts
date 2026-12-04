export type Plan='monthly'|'lifetime';
export type LicenseStatus='active'|'past_due'|'canceled'|'refunded'|'revoked';
export interface License {id:string;keyHash:string;email:string;plan:Plan;status:LicenseStatus;customerId?:string|null;subscriptionId?:string|null;transactionId?:string|null;expiresAt?:string|null;maxSeats:number}
export interface Repo {
 eventSeen(id:string):Promise<boolean>; claimEvent(id:string,type:string):Promise<boolean>; releaseEvent(id:string):Promise<void>; markEvent(id:string,type:string):Promise<void>;
 insertLicense(l:License):Promise<void>; getLicense(hash:string):Promise<License|null>; bySubscription(id:string):Promise<License|null>; byCustomer(customer:string):Promise<License|null>; byTransaction(id:string):Promise<License|null>; updateLicense(id:string,patch:Partial<License>):Promise<void>;
 activations(id:string):Promise<string[]>; activate(id:string,device:string):Promise<void>; touch(id:string,device:string):Promise<void>; deactivate(id:string,device:string):Promise<void>;
}
const enc=new TextEncoder();
export async function sha256(s:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(s));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('')}
export async function verifySignature(raw:string,header:string,secret:string,now=Math.floor(Date.now()/1000),windowSec=300){
 const parts=Object.fromEntries(header.split(';').map(x=>{const i=x.indexOf('=');return i<0?['','']:[x.slice(0,i).trim(),x.slice(i+1).trim()]}));
 if(!/^\d+$/.test(parts.ts||'')||!parts.h1)return false;const ts=Number(parts.ts);if(!Number.isSafeInteger(ts)||Math.abs(now-ts)>windowSec)return false;
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const sig=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(`${parts.ts}:${raw}`)));
 const expected=[...sig].map(x=>x.toString(16).padStart(2,'0')).join('');const got=parts.h1.toLowerCase();let diff=expected.length^got.length;for(let i=0;i<Math.max(expected.length,got.length);i++)diff|=(expected.charCodeAt(i)||0)^(got.charCodeAt(i)||0);return diff===0;
}
export function makeKey(){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const bytes=crypto.getRandomValues(new Uint8Array(20));const chars=[...bytes].map(b=>alphabet[b%alphabet.length]);return 'BC-'+[0,4,8,12].map(i=>chars.slice(i,i+4).join('')).join('-')}
const obj=(v:any)=>v&&typeof v==='object'?v:{};
export async function processPaddleEvent(repo:Repo,event:any,maxSeats=3,deliver?:(email:string,key:string)=>Promise<void>){
 const id=String(event?.event_id||'');const type=String(event?.event_type||'');if(!id||!type)throw new Error('Malformed Paddle event');if(!await repo.claimEvent(id,type))return {duplicate:true};
 const d=obj(event.data);const customer=obj(d.customer);const email=String(customer.email||d.email||'').trim().toLowerCase();const customerId=customer.id||d.customer_id||null;
 if(type==='transaction.completed'){
   const items=Array.isArray(d.items)?d.items:(Array.isArray(d.details?.line_items)?d.details.line_items:[]);const priceIds=items.map((i:any)=>i.price?.id||i.price_id||'').join(' ').toLowerCase();const custom=obj(d.custom_data);const subId=d.subscription_id||null;const recurring=items.some((i:any)=>!!(i.price?.billing_cycle||i.billing_cycle));const plan:Plan=(custom.plan==='lifetime'||priceIds.includes('lifetime')||(!subId&&!recurring))?'lifetime':'monthly';const txnId=d.id||id;const existing=subId?await repo.bySubscription(subId):null;if(existing){await repo.updateLicense(existing.id,{status:'active',expiresAt:d.next_billed_at||existing.expiresAt});}else{const key=makeKey();const keyHash=await sha256(key);const lic:License={id:crypto.randomUUID(),keyHash,email,plan,status:'active',customerId,subscriptionId:subId,transactionId:txnId,expiresAt:d.next_billed_at||null,maxSeats};await repo.insertLicense(lic);if(deliver&&email)try{await deliver(email,key)}catch{/* safe degradation; support can recover after verifying purchase */}}
 } else if(type.startsWith('subscription.')){
   const subId=d.id||d.subscription_id;let lic=subId?await repo.bySubscription(subId):null;if(!lic&&customerId)lic=await repo.byCustomer(customerId);
   if(lic){const status:LicenseStatus=type==='subscription.canceled'?'canceled':type==='subscription.past_due'?'past_due':'active';const ends=d.next_billed_at||d.billing_period?.ends_at||null;await repo.updateLicense(lic.id,{status,subscriptionId:subId||lic.subscriptionId,expiresAt:ends});}
 } else if(type==='adjustment.created'){
   const action=String(d.action||d.status||'').toLowerCase();if(['refund','chargeback','charge_back'].some(x=>action.includes(x))){let lic=d.subscription_id?await repo.bySubscription(d.subscription_id):null;if(!lic&&d.transaction_id)lic=await repo.byTransaction(d.transaction_id);if(!lic&&customerId)lic=await repo.byCustomer(customerId);if(lic)await repo.updateLicense(lic.id,{status:'refunded'});}
 }
 return {duplicate:false};
}
export async function activateLicense(repo:Repo,key:string,device:string){if(!/^BC-(?:[A-HJ-NP-Z2-9]{4}-){3}[A-HJ-NP-Z2-9]{4}$/.test(key)||! /^[\w.:@-]{8,128}$/.test(device))return {ok:false,code:'invalid_request'};const lic=await repo.getLicense(await sha256(key));if(!lic||lic.status!=='active'||(lic.expiresAt&&Date.parse(lic.expiresAt)<Date.now()))return {ok:false,code:'invalid_license'};const seats=await repo.activations(lic.id);if(!seats.includes(device)&&seats.length>=lic.maxSeats)return {ok:false,code:'seat_limit'};if(!seats.includes(device))await repo.activate(lic.id,device);else await repo.touch(lic.id,device);return {ok:true,license:lic,seatsUsed:(await repo.activations(lic.id)).length}}
export async function verifyLicense(repo:Repo,key:string,device?:string){const lic=await repo.getLicense(await sha256(key));const active=!!lic&&lic.status==='active'&&(!lic.expiresAt||Date.parse(lic.expiresAt)>=Date.now());if(lic&&device&&active&& (await repo.activations(lic.id)).includes(device))await repo.touch(lic.id,device);return {valid:active,plan:lic?.plan||null,status:lic?.status||'invalid',expiresAt:lic?.expiresAt||null,seatsUsed:lic?(await repo.activations(lic.id)).length:0,maxSeats:lic?.maxSeats||0}}
