import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.bundle.js";
const owner="P46WrdzpVWVHVC4t6vqIOYcZfxC3";
const env={FIREBASE_API_KEY:"test",FIREBASE_SERVICE_ACCOUNT_JSON:JSON.stringify({project_id:"jameenghar-ffdfd",client_email:"test",private_key:"AA=="}),
 PUSH_ENABLED:"true",CHAT_EMAIL_ENABLED:"true",ZOHO_CHAT_OAUTH_JSON:JSON.stringify({client_id:"test",client_secret:"test",refresh_token:"test",account_id:"123",from_address:"owner@jameenghar.com",region:"in"})};
test("owner test is restricted and reports provider acceptance",async()=>{
 const originalFetch=globalThis.fetch,originalCrypto=globalThis.crypto;
 const calls=[];let identity={localId:"other",email:"other@example.com",emailVerified:true},duplicate=false;
 Object.defineProperty(globalThis,"crypto",{configurable:true,value:{subtle:{importKey:async()=>({}),sign:async()=>new Uint8Array([1]).buffer}}});
 globalThis.fetch=async(url,options={})=>{
  url=String(url);calls.push({url,options});
  const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{"Content-Type":"application/json"}});
  if(url.includes("identitytoolkit"))return json({users:[identity]});
  if(url.includes("oauth2.googleapis"))return json({access_token:"test"});
  if(url.includes("firestore.googleapis")&&options.method==="POST")return json({},duplicate?409:200);
  if(url.includes("firestore.googleapis"))return json({documents:[{name:"/devices/device1",fields:{token:{stringValue:"test-device"}}}]});
  if(url.includes("accounts.zoho"))return json({access_token:"test"});
  if(url.includes("mail.zoho"))return json({status:{code:200}});
  if(url.includes("fcm.googleapis"))return json({name:"test"});
  throw Error("Unexpected request");
 };
 const request=()=>new Request("https://example.test/notification-test",{method:"POST",headers:{Origin:"https://jameenghar.com",Authorization:"Bearer test","Content-Type":"application/json"},body:"{}"});
 try{
  let response=await worker.fetch(request(),env,{});assert.equal(response.status,403);assert.equal(calls.length,1);
  identity={localId:owner,email:"owner@jameenghar.com",emailVerified:true};calls.length=0;
  response=await worker.fetch(request(),env,{});assert.equal(response.status,200);
  const result=await response.json();assert.equal(result.emailAccepted,true);assert.equal(result.pushAccepted,1);
  const email=JSON.parse(calls.find(c=>c.url.includes("mail.zoho")).options.body);
  assert.equal(email.toAddress,"owner@jameenghar.com");
  duplicate=true;response=await worker.fetch(request(),env,{});assert.equal(response.status,429);
 }finally{globalThis.fetch=originalFetch;Object.defineProperty(globalThis,"crypto",{configurable:true,value:originalCrypto});}
});
