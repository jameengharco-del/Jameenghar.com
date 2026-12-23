import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {classify,replyFor,whatsappLink,whatsappReply} from "../whatsapp-assistant/core.js";
import {cleanDraft,saveDraft,readDraft,clearDraft} from "../whatsapp-assistant/listing-handoff.js";
import worker,{validSignature,eligibleMessage,incomingMessages,handleMessages} from "../whatsapp-assistant/worker.js";

const msg={id:"abc",from:"919999999999",timestamp:String(Math.floor(Date.now()/1000)),type:"text",text:{body:"post property"}};
const payload={object:"whatsapp_business_account",entry:[{changes:[{field:"messages",value:{metadata:{phone_number_id:"123"},messages:[msg]}}]}]};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),get:k=>m.get(k)||null,put:(k,v)=>m.set(k,v),delete:k=>m.delete(k)}};
test("routes common buyer, seller and support questions",()=>{
 for(const [q,i] of [["Mujhe plot chahiye","buy"],["property bechni hai","sell"],["3","buyer"],["4","seller"],["update listing","update"],["forgot password","password"],["private document","privacy"],["unknown","menu"]])assert.equal(classify(q),i,q);
 assert.match(replyFor("mujhe plot chahiye").text,/location/);
 assert.match(whatsappLink("sell"),/^https:\/\/wa\.me\/919783813961\?/);
 assert.match(whatsappReply("sell"),/seller-dashboard/);
});
test("listing handoff validates, expires and clears without storing private fields",()=>{
 const d={title:"Plot",transactionType:"sale",propertyType:"Plot",city:"Jaipur",locality:"Sanganer",askingPrice:"4500000",area:"1200",areaUnit:"Sq Ft",password:"secret"};
 const s=storage();assert.ok(saveDraft(d,s,100));assert.equal(readDraft(s,101).password,undefined);
 assert.equal(cleanDraft({...d,area:"-1"}),null);assert.equal(readDraft(s,1800101),null);
 saveDraft(d,s,200);clearDraft(s);assert.equal(readDraft(s,201),null);
});
test("webhook signature and phone filtering",async()=>{
 const raw=JSON.stringify(payload),sig="sha256="+createHmac("sha256","secret").update(raw).digest("hex");
 assert.equal(await validSignature(raw,sig,"secret"),true);assert.equal(await validSignature(raw,sig,"wrong"),false);
 assert.equal(incomingMessages(payload,"wrong").length,0);assert.equal(incomingMessages(payload,"123").length,1);
 assert.equal(eligibleMessage({...msg,timestamp:"1"}),false);
 const r=await worker.fetch(new Request("https://example.test/webhook",{method:"POST",body:raw}),{});
 assert.equal(r.status,403);
 const verified=await worker.fetch(new Request("https://example.test/webhook?hub.mode=subscribe&hub.verify_token=x&hub.challenge=123"),{WA_VERIFY_TOKEN:"x"});
 assert.equal(await verified.text(),"123");
});
test("outbound is off by default; enabled replies deduplicate and respect STOP",async()=>{
 let calls=0;const send=async()=>{calls++;return new Response("ok")},state=storage();
 const env={WA_STATE:state,WA_PHONE_NUMBER_ID:"123",WA_ACCESS_TOKEN:"test",WA_GRAPH_VERSION:"v23.0"};
 await handleMessages(payload,env,send);assert.equal(calls,0);
 env.REPLIES_ENABLED="true";await handleMessages(payload,env,send);await handleMessages(payload,env,send);assert.equal(calls,1);
 const p=structuredClone(payload),m=p.entry[0].changes[0].value.messages[0];m.id="stop";m.text.body="STOP";
 await handleMessages(p,env,send);m.id="next";m.text.body="buy";await handleMessages(p,env,send);assert.equal(calls,1);
});
import {predictIntent} from "../whatsapp-assistant/intent-model.js";
test("local intent model recognizes paraphrases and declines unknown input",()=>{
 assert.equal(predictIntent("where are my saved properties"),"buyer");
 assert.equal(predictIntent("change property price"),"update");
 assert.equal(predictIntent("xyz qwerty"),null);
 assert.equal(classify("buyer dashboard"),"buyer");
 assert.equal(classify("seller dashboard"),"seller");
});
