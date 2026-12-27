import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.bundle.js";
const owner="P46WrdzpVWVHVC4t6vqIOYcZfxC3";
const env={FIREBASE_API_KEY:"test",FIREBASE_SERVICE_ACCOUNT_JSON:JSON.stringify({project_id:"jameenghar-ffdfd",client_email:"test",private_key:"AA=="}),
 PUSH_ENABLED:"true",CHAT_EMAIL_ENABLED:"true",ZOHO_CHAT_OAUTH_JSON:JSON.stringify({client_id:"test",client_secret:"test",refresh_token:"test",account_id:"123",from_address:"owner@jameenghar.com",region:"in"})};
test('verified enquiry queues one seller push across retries; opted-out seller excluded',async t=>{
 let sent=0,jobs=new Set(),devices=[];
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{importKey:async()=>({}),sign:async()=>new Uint8Array([1]).buffer}}});
 t.after(()=>Object.defineProperty(globalThis,'crypto',original));
 const doc=(name,data)=>({name,fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,{[typeof v==='boolean'?'booleanValue':'stringValue']:v}]))});
 t.mock.method(globalThis,'fetch',async u=>{
  const url=String(u),j=Response.json;
  if(url.includes('identitytoolkit'))return j({users:[{localId:'buyer',emailVerified:true}]});
  if(url.includes('oauth2.googleapis'))return j({access_token:'test'});
  if(url.includes('/marketDemands/'))return j(doc('d',{creatorUid:'buyer',status:'open',verification:'email',purpose:'Buy'}));
  if(url.includes('/sellerIdentity?'))return j({documents:[true,false].map(b=>doc('/seller/'+b,{alertsEnabled:b,role:'broker'}))});
  if(url.includes('/sellerApplications?'))return j({documents:[]});
  if(url.includes('/devices?')){devices.push(url.split('/devices?')[0].split('/').pop());return j({documents:[doc('/devices/d',{token:'fake'})]})}
  if(url.includes('/sellerPushJobs?')){const seen=jobs.has(url);jobs.add(url);return j({},{status:seen?409:200})}
  if(url.includes('fcm.googleapis')){sent++;return j({name:'fake'})}
  throw Error('unhandled mock');
 });
 for(let i=0;i<2;i++){
  let task;
  const response=await worker.fetch(new Request('https://example.invalid/new-lead',{method:'POST',headers:{Origin:'https://jameenghar.com',Authorization:'Bearer dummy'},body:JSON.stringify({id:'a'.repeat(20)})}),env,{waitUntil:p=>task=p});
  assert.equal(response.status,202);await task;
 }
 assert.deepEqual(devices,['true','true']);assert.equal(jobs.size,1);assert.equal(sent,1);
});
