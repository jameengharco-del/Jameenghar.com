import {providerRequest} from "./request.js";
import {deliverChat,chatEmail,chatPush} from "./chat-delivery.js";
// Private notification service. Disabled until configured with a service account
// secret and a public Web Push key. No listing or social publication is performed.
import {matchBuyerListing} from "../smart-match-core.js";
import {parseGoogleMapsPin} from "../property-location.js";
const ORIGINS=new Set(["https://jameenghar.com","https://www.jameenghar.com"]);
const PROJECT="jameenghar-ffdfd";
const base="https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents";
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
function decode(v){if(!v)return null;if("stringValue" in v)return v.stringValue;if("integerValue" in v)return Number(v.integerValue);if("doubleValue" in v)return v.doubleValue;if("booleanValue" in v)return v.booleanValue;if("timestampValue" in v)return v.timestampValue;if(v.mapValue)return unpack(v.mapValue.fields||{});if(v.arrayValue)return (v.arrayValue.values||[]).map(decode);return null;}
function unpack(fields){return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,decode(v)]));}
function pack(x){return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==="boolean"?{booleanValue:v}:typeof v==="number"?{integerValue:String(v)}:{stringValue:String(v)}]));}
async function token(env){
 const sa=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
 if(sa.project_id!==PROJECT||!sa.client_email||!sa.private_key)throw Error("configuration");
 const now=Math.floor(Date.now()/1000);
 const head=b64(enc.encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
 const body=b64(enc.encode(JSON.stringify({iss:sa.client_email,scope:"https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600})));
 const der=Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,"")),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey("pkcs8",der,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,enc.encode(head+"."+body));
 const r=await providerRequest("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:head+"."+body+"."+b64(sig)})});
 if(!r.ok)throw Error("authorization");return (await r.json()).access_token;
}
function headers(t){return {Authorization:"Bearer "+t,"Content-Type":"application/json"};}
async function read(path,t){const r=await providerRequest(base+"/"+path,{headers:headers(t)});if(r.status===404)return null;if(!r.ok)throw Error("read");const d=await r.json();return {id:d.name.split("/").at(-1),...unpack(d.fields||{})};}
async function list(path,t){
 const out=[];let page="";
 do{const r=await providerRequest(base+"/"+path+"?pageSize=100"+(page?"&pageToken="+encodeURIComponent(page):""),{headers:headers(t)});if(!r.ok)throw Error("list");const j=await r.json();
  for(const d of j.documents||[])out.push({id:d.name.split("/").at(-1),...unpack(d.fields||{})});page=j.nextPageToken||"";
 }while(page&&out.length<1000);
 if(page)throw Error("pagination limit");return out;
}
async function create(path,id,data,t){
 const r=await providerRequest(base+"/"+path+"?documentId="+encodeURIComponent(id),{method:"POST",headers:headers(t),body:JSON.stringify({fields:pack(data)})});
 if(r.status===409)return false;if(!r.ok)throw Error("write");return true;
}
async function send(device,title,body,t,tag){
 const r=await providerRequest("https://fcm.googleapis.com/v1/projects/"+PROJECT+"/messages:send",{method:"POST",headers:headers(t),body:JSON.stringify({message:{token:device.token,notification:{title,body},data:{url:"https://jameenghar.com/seller-dashboard.html",tag},webpush:{notification:{tag},fcm_options:{link:"https://jameenghar.com/seller-dashboard.html"}}}})});
 return r.ok;
}
function ownerMatch(d,p,privatePin){
 if(p.status!=="active")return false;
 const point=parseGoogleMapsPin(privatePin||"");
 const listing={kind:p.propertyType,purpose:p.transactionType==="rent"?"Rent":"Buy",price:p.askingPrice,area:p.area+" "+p.areaUnit,locality:p.locality,city:p.city};
 const demand={...d};
 if(point){demand.latCell=d.latCell;demand.lngCell=d.lngCell;}
 return !!matchBuyerListing(demand,listing,point) && !!point && Math.hypot((point.lat-d.latCell/100)*111,(point.lng-d.lngCell/100)*111*Math.cos(point.lat*Math.PI/180))<=2;
}
// Bounded, per-isolate throttling. No personal data in logs.
const windows=new Map();
function permitted(key,max,now=Date.now()){
 const bucket=windows.get(key);
 if(bucket&&now<bucket.end)return ++bucket.count<=max;
 if(windows.size>=4096){
  for(const [id,b] of windows)if(b.end<=now)windows.delete(id);
  if(windows.size>=4096)return false;
 }
 windows.set(key,{count:1,end:now+60000});
 return true;
}
async function batchRecords(kind,ids,t){
 const prefix=base.slice(base.indexOf('projects/'))+'/'+kind+'/';
 const unique=[...new Set(ids.filter(id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,150}$/.test(id)))];
 const records=new Map();
 for(let i=0;i<unique.length;i+=20){
  const documents=unique.slice(i,i+20).map(id=>prefix+id);
  const mask=kind==='marketplacePrivate'?['mapPin']:['status','proofDocumentId','propertyType','transactionType','askingPrice','area','areaUnit','locality','city'];
  const res=await providerRequest(base+':batchGet',{method:'POST',headers:headers(t),body:JSON.stringify({documents,mask:{fieldPaths:mask}})});
  if(!res.ok)throw Error('Batch lookup failed');
  for(const {found} of await res.json()){
   if(found&&documents.includes(found.name))records.set(found.name.slice(prefix.length),unpack(found.fields||{}));
  }
 }
 return records;
}
async function notifyLead(uid,id,t){
 if(!/^[A-Za-z0-9]{20}$/.test(id))throw Error("invalid");
 const d=await read("marketDemands/"+id,t);
 if(!d||d.creatorUid!==uid||d.status!=="open"||d.verification!=="email"||!["Buy","Rent"].includes(d.purpose))throw Error("not authorized");
 const identities=await list("sellerIdentity",t),apps=await list("sellerApplications",t);
 const owners=new Set(identities.filter(s=>s.alertsEnabled===true&&s.role==='owner').map(s=>s.id));
 const bySeller=new Map();
 for(const a of apps)if(owners.has(a.sellerUid)){
  if(!bySeller.has(a.sellerUid))bySeller.set(a.sellerUid,[]);
  bySeller.get(a.sellerUid).push(a.propertyId);
 }
 const properties=await batchRecords('marketplaceProperties',[...bySeller.values()].flat(),t);
 const pins=await batchRecords('marketplacePrivate',[...properties.values()].filter(p=>p.status==='active').map(p=>p.proofDocumentId),t);
 let sent=0;
 for(const s of identities){
  if(s.alertsEnabled!==true)continue;
  let eligible=s.role==="broker";
  if(s.role==="owner"){
   for(const propertyId of bySeller.get(s.id)||[]){
    const p=properties.get(propertyId);
    if(!p||p.status!=="active")continue;
    const proof=pins.get(p.proofDocumentId);
    if(ownerMatch(d,p,proof?.mapPin)){eligible=true;break;}
   }
  }
  if(!eligible)continue;
  const devices=await list("sellerPush/"+s.id+"/devices",t);
  for(const device of devices){
   const job=await create("sellerPushJobs",id+"_"+device.id,{kind:"lead",createdAt:new Date().toISOString()},t);
   if(job&&await send(device,"JameenGhar · New lead","A verified requirement is available in Leads Universe.",t,"lead-"+id))sent++;
  }
 }
 return sent;
}
async function reminders(t){
 let sent=0;
 for(const d of await list("sellerListingDrafts",t)){
  if(!d.remindersEnabled||d.status!=="draft")continue;
  const last=Date.parse(d.updatedAt||d.createdAt||"");
  if(!Number.isFinite(last)||Date.now()-last<86400000)continue;
  const day=Math.floor((Date.now()-last)/86400000);
  if(!await create("sellerPushJobs","draft_"+d.id+"_"+last+"_"+day,{kind:"resume",createdAt:new Date().toISOString()},t))continue;
  await create("sellerInbox/"+d.id+"/items","resume_"+last+"_"+day,{type:"resume_listing",createdAt:new Date().toISOString()},t);
  for(const device of await list("sellerPush/"+d.id+"/devices",t)){
   if(await send(device,"JameenGhar · Saved listing","Your saved property draft is ready to continue.",t,"resume-"+day))sent++;
  }
 }
 return sent;
}
function response(obj,status,origin){const h={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};if(ORIGINS.has(origin)){h["Access-Control-Allow-Origin"]=origin;h["Access-Control-Allow-Headers"]="Authorization, Content-Type";h["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";}return new Response(JSON.stringify(obj),{status,headers:h});}
export {ownerMatch,unpack};

async function runOwnerNotificationTest(user,env){
 const owner="P46WrdzpVWVHVC4t6vqIOYcZfxC3", email=String(user.email||"").toLowerCase();
 if(user.localId!==owner||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {status:403,body:{error:"Owner account required"}};
 const t=await token(env);
 const bucket=Math.floor(Date.now()/60000);
 if(!await create("chatDeliveryJobs","diagnostic_"+owner+"_"+bucket,{kind:"diagnostic",createdAt:new Date().toISOString()},t))
  return {status:429,body:{error:"Please wait one minute before testing again."}};
 const result={emailAccepted:false,pushAccepted:0,registeredDevices:0,errors:[]};
 try{result.emailAccepted=await chatEmail({email,emailEnabled:true},"buyer",env,true);if(!result.emailAccepted)result.errors.push("email not configured");}
 catch{result.errors.push("email provider rejected or unavailable");}
 try{
  const devices=await list("chatAlertProfiles/"+owner+"/devices",t);result.registeredDevices=devices.length;
  if(env.PUSH_ENABLED==="true")for(const device of devices){try{await chatPush(device,"buyer",t,"jgh-diagnostic");result.pushAccepted++;}catch{result.errors.push("push provider rejected or unavailable");}}
 }catch{result.errors.push("device lookup failed");}
 return {status:200,body:result};
}

export default {
 async fetch(req,env,ctx){
  const origin=req.headers.get("Origin"),url=new URL(req.url);
  if(!ORIGINS.has(origin))return response({error:"origin"},403,origin);
  if(req.method==="OPTIONS")return response({},200,origin);
  if(!env.FIREBASE_SERVICE_ACCOUNT_JSON)return response({error:"not configured"},503,origin);
  if(req.method==="GET"&&url.pathname==="/config"){
   if(env.PUSH_ENABLED!=="true"||!env.WEB_PUSH_PUBLIC_KEY)return response({error:"not configured"},503,origin);
   return response({vapidKey:env.WEB_PUSH_PUBLIC_KEY,chatEmailEnabled:env.CHAT_EMAIL_ENABLED==="true"&&!!env.ZOHO_CHAT_OAUTH_JSON},200,origin);
  }
  if(url.pathname==="/new-lead"&&env.PUSH_ENABLED!=="true")return response({error:"not configured"},503,origin);
  if(url.pathname==="/chat-message"&&env.PUSH_ENABLED!=="true"&&env.CHAT_EMAIL_ENABLED!=="true")return response({error:"not configured"},503,origin);
  if(req.method!=="POST"||!["/new-lead","/chat-message","/notification-test"].includes(url.pathname))return response({error:"not found"},404,origin);
  try{
   const ip=req.headers.get("CF-Connecting-IP");
   if(ip&&!permitted("ip:"+ip,120))return response({error:"rate limited"},429,origin);
   const idToken=(req.headers.get("Authorization")||"").replace(/^Bearer /,"");
   const identity=await providerRequest("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+encodeURIComponent(env.FIREBASE_API_KEY),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken})});
   const user=(await identity.json()).users?.[0];
   if(!identity.ok||!user?.localId||user.disabled)return response({error:"unauthorized"},401,origin);
   if(!user.emailVerified)return response({error:url.pathname==="/notification-test"?"Verified Firebase email required":"unauthorized"},401,origin);
   if(!permitted("user:"+user.localId+":"+url.pathname,url.pathname==="/chat-message"?60:12))return response({error:"rate limited"},429,origin);
   const body=await req.json();
   if(url.pathname==="/notification-test"){const result=await runOwnerNotificationTest(user,env);return response(result.body,result.status,origin);}
   if(url.pathname==="/chat-message"){
    if(!/^[A-Za-z0-9_-]{1,160}$/.test(body.threadId||"")||!/^[A-Za-z0-9]{20}$/.test(body.messageId||""))return response({error:"invalid"},400,origin);
    ctx.waitUntil((async()=>{try{await deliverChat(user.localId,body.threadId,body.messageId,env);}catch{console.error("Chat notification failed");}})());
    return response({ok:true,queued:true},202,origin);
   }
   if(!/^[A-Za-z0-9]{20}$/.test(body.id||""))return response({error:"invalid"},400,origin);
   ctx.waitUntil((async()=>{try{await notifyLead(user.localId,body.id,await token(env));}catch{console.error("Lead notification failed");}})());return response({ok:true,queued:true},202,origin);
  }catch{return response({error:"notification failed"},400,origin);}
 },
 async scheduled(event,env,ctx){
  if(env.PUSH_ENABLED!=="true"||!env.FIREBASE_SERVICE_ACCOUNT_JSON)return;
  ctx.waitUntil((async()=>{try{await reminders(await token(env));}catch{console.error("Reminder run failed");}})());
 }
};
