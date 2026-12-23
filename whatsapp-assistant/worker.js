import {whatsappReply} from "./core.js";

const MAX_BYTES=256000;
function response(body,status=200){return new Response(body,{status,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});}
export async function validSignature(body,signature,secret){
  if(!secret||!/^sha256=[a-f0-9]{64}$/i.test(signature||""))return false;
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  const bytes=Uint8Array.from(signature.slice(7).match(/../g),v=>parseInt(v,16));
  return crypto.subtle.verify("HMAC",key,bytes,new TextEncoder().encode(body));
}
export function eligibleMessage(message,now=Date.now()){
  const ts=Number(message?.timestamp)*1000;
  return typeof message?.id==="string" && /^\d{8,15}$/.test(message?.from||"") &&
    Number.isFinite(ts) && ts<=now+60000 && now-ts<23*60*60*1000 &&
    ["text","image","video","audio","document","location","interactive"].includes(message.type);
}
export function incomingMessages(payload,phoneId){
  if(payload?.object!=="whatsapp_business_account"||!phoneId)return [];
  return (payload.entry||[]).flatMap(e=>(e.changes||[]).flatMap(c=>{
    const v=c.value;
    return c.field==="messages"&&String(v?.metadata?.phone_number_id)===String(phoneId)?(v.messages||[]):[];
  }));
}
export async function handleMessages(payload,env,fetcher=fetch){
  // No outbound network call until an operator explicitly enables it after checking costs.
  if(env.REPLIES_ENABLED!=="true"||!env.WA_ACCESS_TOKEN||!env.WA_PHONE_NUMBER_ID||!/^v\d+\.\d+$/.test(env.WA_GRAPH_VERSION||"")||!env.WA_STATE)return;
  const state=env.WA_STATE;
  for(const m of incomingMessages(payload,env.WA_PHONE_NUMBER_ID)){
    if(!eligibleMessage(m))continue;
    const dedup="msg:"+m.id, opt="stop:"+m.from;
    if(await state.get(dedup))continue;
    const text=m.type==="text"?(m.text?.body||""):m.type==="interactive"?(m.interactive?.button_reply?.title||m.interactive?.list_reply?.title||""):"";
    if(/^(stop|unsubscribe|band|रोकें)[ .!]*$/i.test(text.trim())){await state.put(opt,"1");await state.put(dedup,"1",{expirationTtl:604800});continue;}
    if(/^(start|resume)[ .!]*$/i.test(text.trim()))await state.delete(opt);
    if(await state.get(opt))continue;
    // Only user-initiated service replies. This worker never sends templates or proactive messages.
    const body={messaging_product:"whatsapp",to:m.from,type:"text",text:{body:["image","video","audio","document","location"].includes(m.type)?"Please use the secure listing form for photos, video and private proof. "+whatsappReply("sell"):whatsappReply(text||"menu")}};
    const res=await fetcher("https://graph.facebook.com/"+env.WA_GRAPH_VERSION+"/"+env.WA_PHONE_NUMBER_ID+"/messages",{
      method:"POST",headers:{authorization:"Bearer "+env.WA_ACCESS_TOKEN,"content-type":"application/json"},body:JSON.stringify(body)
    });
    if(res.ok)await state.put(dedup,"1",{expirationTtl:604800});
  }
}
export default {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(url.pathname!=="/webhook")return response("Not found",404);
  if(request.method==="GET"){
    if(env.WA_VERIFY_TOKEN&&url.searchParams.get("hub.mode")==="subscribe"&&url.searchParams.get("hub.verify_token")===env.WA_VERIFY_TOKEN)
      return response(url.searchParams.get("hub.challenge")||"");
    return response("Forbidden",403);
  }
  if(request.method!=="POST")return response("Method not allowed",405);
  if(Number(request.headers.get("content-length")||0)>MAX_BYTES)return response("Too large",413);
  const raw=await request.text();
  if(new TextEncoder().encode(raw).length>MAX_BYTES)return response("Too large",413);
  if(!await validSignature(raw,request.headers.get("x-hub-signature-256"),env.WA_APP_SECRET))return response("Forbidden",403);
  let payload;try{payload=JSON.parse(raw);}catch{return response("Invalid JSON",400);}
  if(env.REPLIES_ENABLED==="true")ctx.waitUntil(handleMessages(payload,env).catch(()=>{}));
  return response("OK");
}};
