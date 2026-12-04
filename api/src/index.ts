import { activateLicense, processPaddleEvent, verifyLicense, verifySignature, sha256, type License, type Repo } from './core';
interface Env {DB:D1Database;PADDLE_WEBHOOK_SECRET:string;RESEND_API_KEY?:string;RESEND_FROM?:string;MAX_SEATS?:string;ALLOWED_ORIGIN?:string}
class D1Repo implements Repo {
 constructor(private db:D1Database){}
 async eventSeen(id:string){return !!(await this.db.prepare('SELECT 1 FROM processed_events WHERE event_id=?').bind(id).first())}
 async claimEvent(id:string,type:string){const r=await this.db.prepare('INSERT OR IGNORE INTO processed_events(event_id,event_type) VALUES(?,?)').bind(id,type).run();return (r.meta?.changes||0)>0}
 async markEvent(id:string,type:string){await this.claimEvent(id,type)}
 async releaseEvent(id:string){await this.db.prepare('DELETE FROM processed_events WHERE event_id=?').bind(id).run()}
 async insertLicense(l:License){await this.db.prepare('INSERT INTO licenses(id,key_hash,email,plan,status,paddle_customer_id,paddle_subscription_id,paddle_transaction_id,expires_at,max_seats) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(l.id,l.keyHash,l.email,l.plan,l.status,l.customerId||null,l.subscriptionId||null,l.transactionId||null,l.expiresAt||null,l.maxSeats).run()}
 private parse(r:any):License|null{return r?{id:r.id,keyHash:r.key_hash,email:r.email,plan:r.plan,status:r.status,customerId:r.paddle_customer_id,subscriptionId:r.paddle_subscription_id,transactionId:r.paddle_transaction_id,expiresAt:r.expires_at,maxSeats:r.max_seats}:null}
 async getLicense(hash:string){return this.parse(await this.db.prepare('SELECT * FROM licenses WHERE key_hash=?').bind(hash).first())}
 async bySubscription(id:string){return this.parse(await this.db.prepare('SELECT * FROM licenses WHERE paddle_subscription_id=?').bind(id).first())}
 async byCustomer(id:string){return this.parse(await this.db.prepare('SELECT * FROM licenses WHERE paddle_customer_id=? ORDER BY created_at DESC LIMIT 1').bind(id).first())}
 async byTransaction(id:string){return this.parse(await this.db.prepare('SELECT * FROM licenses WHERE paddle_transaction_id=?').bind(id).first())}
 async updateLicense(id:string,p:Partial<License>){const cols:Record<string,string>={status:'status',subscriptionId:'paddle_subscription_id',expiresAt:'expires_at'};const entries=Object.entries(p).filter(([k,v])=>cols[k]&&v!==undefined);if(!entries.length)return;await this.db.prepare(`UPDATE licenses SET ${entries.map(([k])=>`${cols[k]}=?`).join(',')},updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(...entries.map(([,v])=>v),id).run()}
 async activations(id:string){const r=await this.db.prepare('SELECT device_id FROM activations WHERE license_id=?').bind(id).all();return (r.results||[]).map((x:any)=>x.device_id)}
 async activate(id:string,device:string){await this.db.prepare('INSERT OR IGNORE INTO activations(license_id,device_id) VALUES(?,?)').bind(id,device).run()}
 async touch(id:string,device:string){await this.db.prepare('UPDATE activations SET last_seen_at=CURRENT_TIMESTAMP WHERE license_id=? AND device_id=?').bind(id,device).run()}
 async deactivate(id:string,device:string){await this.db.prepare('DELETE FROM activations WHERE license_id=? AND device_id=?').bind(id,device).run()}
}
const json=(data:unknown,status=200,origin='*')=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,paddle-signature'}});
export async function handleRequest(request:Request,env:Env,repo:Repo=new D1Repo(env.DB)):Promise<Response>{
 const url=new URL(request.url);const origin=env.ALLOWED_ORIGIN||'*';if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,paddle-signature'}});
 if(url.pathname==='/health'&&request.method==='GET')return json({ok:true,service:'bug-capsule-api'},200,origin);
 if(url.pathname==='/v1/webhooks/paddle'&&request.method==='POST'){
  const raw=await request.text();const sig=request.headers.get('Paddle-Signature')||'';if(!env.PADDLE_WEBHOOK_SECRET||!await verifySignature(raw,sig,env.PADDLE_WEBHOOK_SECRET))return json({error:'invalid_signature'},401,origin);
  try{const event=JSON.parse(raw);const deliver=env.RESEND_API_KEY?async(email:string,key:string)=>{const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:`Bearer ${env.RESEND_API_KEY}`,'content-type':'application/json'},body:JSON.stringify({from:env.RESEND_FROM||'Bug Capsule <licenses@example.com>',to:[email],subject:'Your Bug Capsule Pro License Key',text:`Thank you for your purchase. Your License Key is: ${key}\n\nKeep it private. Activate it in Bug Capsule. If you need help, contact support.`})});if(!r.ok)throw new Error(`Resend ${r.status}`)}:undefined;const result=await processPaddleEvent(repo,event,Math.max(1,Math.min(10,Number(env.MAX_SEATS)||3)),deliver);return json({received:true,...result},200,origin)}catch{try{const parsed=JSON.parse(raw);if(parsed?.event_id)await repo.releaseEvent(String(parsed.event_id))}catch{}return json({error:'webhook_processing_failed'},400,origin)}
 }
 if(url.pathname.startsWith('/v1/license/')){
  if(request.method!=='POST')return json({error:'method_not_allowed'},405,origin);let body:any;try{body=await request.json()}catch{return json({error:'invalid_json'},400,origin)}
  const key=typeof body?.licenseKey==='string'?body.licenseKey.trim():'';const device=typeof body?.deviceId==='string'?body.deviceId.trim():'';if(!key)return json({error:'licenseKey_required'},400,origin);
  if(url.pathname==='/v1/license/activate'){const result=await activateLicense(repo,key,device);if(!result.ok)return json({error:result.code},result.code==='invalid_request'?400:result.code==='seat_limit'?409:403,origin);return json({valid:true,plan:result.license!.plan,status:result.license!.status,expiresAt:result.license!.expiresAt||null,seatsUsed:result.seatsUsed,maxSeats:result.license!.maxSeats},200,origin)}
  if(url.pathname==='/v1/license/verify'){return json(await verifyLicense(repo,key,device),200,origin)}
  if(url.pathname==='/v1/license/deactivate'){if(!/^[\w.:@-]{8,128}$/.test(device))return json({error:'invalid_device_id'},400,origin);const lic=await repo.getLicense(await sha256(key));if(!lic)return json({error:'invalid_license'},403,origin);await repo.deactivate(lic.id,device);return json({deactivated:true,seatsUsed:(await repo.activations(lic.id)).length},200,origin)}
 }
 return json({error:'not_found'},404,origin);
}
export default {fetch:(request:Request,env:Env)=>handleRequest(request,env)};
