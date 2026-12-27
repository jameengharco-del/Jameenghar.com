import {providerRequest} from "./request.js";
// Delivery is restricted to the other participant of an existing private conversation.
function chatTarget(thread,demand,message,uid){
 if(!thread||!demand||!message||message.senderUid!==uid||typeof demand.creatorUid!=="string"||
    typeof thread.sellerUid!=="string"||demand.creatorUid===thread.sellerUid)return null;
 if(uid===thread.sellerUid)return {uid:demand.creatorUid,side:"buyer"};
 if(uid===demand.creatorUid)return {uid:thread.sellerUid,side:"seller"};
 return null;
}
function chatPath(side){return side==="seller"?"/seller-dashboard.html?view=chat":"/?buyer=1&view=chat";}
async function chatPush(device,side,t,tag){
 const r=await providerRequest("https://fcm.googleapis.com/v1/projects/"+PROJECT+"/messages:send",{
  method:"POST",headers:headers(t),body:JSON.stringify({message:{token:device.token,
   data:{side,tag},webpush:{headers:{Urgency:"high"}}}})});
 if(!r.ok)throw Error("push");
}
async function chatEmail(profile,side,env,diagnostic=false){
 if(env.CHAT_EMAIL_ENABLED!=="true"||!env.ZOHO_CHAT_OAUTH_JSON||profile.emailEnabled!==true||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email||""))return false;
 const z=JSON.parse(env.ZOHO_CHAT_OAUTH_JSON);
 const region=["in","com","eu","com.au","jp","ca"].includes(z.region)?z.region:null;
 if(!region||!z.client_id||!z.client_secret||!z.refresh_token||!z.account_id||!z.from_address)throw Error("email configuration");
 const auth=await providerRequest("https://accounts.zoho."+region+"/oauth/v2/token",{method:"POST",
  body:new URLSearchParams({grant_type:"refresh_token",client_id:z.client_id,client_secret:z.client_secret,refresh_token:z.refresh_token})});
 if(!auth.ok)throw Error("email authorization");
 const access=(await auth.json()).access_token;if(!access)throw Error("email authorization");
 const r=await providerRequest("https://mail.zoho."+region+"/api/accounts/"+encodeURIComponent(z.account_id)+"/messages",{
  method:"POST",headers:{Authorization:"Zoho-oauthtoken "+access,"Content-Type":"application/json"},
  body:JSON.stringify({fromAddress:z.from_address,toAddress:profile.email,subject:diagnostic?"JameenGhar notification test":"New JameenGhar message",
   mailFormat:"plaintext",content:diagnostic?"This is your requested JameenGhar notification test.":"You have a new private message. Sign in to read it: https://jameenghar.com"+chatPath(side)})});
 if(!r.ok||(await r.json()).status?.code!==200)throw Error("email delivery");
 return true;
}
async function deliverChat(uid,threadId,messageId,env){
 if(!/^[A-Za-z0-9_-]{1,160}$/.test(threadId||"")||!/^[A-Za-z0-9]{20}$/.test(messageId||""))throw Error("invalid");
 const t=await token(env);
 const thread=await read("marketConversations/"+threadId,t);
 if(!thread||!/^[A-Za-z0-9]{20}$/.test(thread.demandId||""))throw Error("not authorized");
 const [message,demand]=await Promise.all([read("marketConversations/"+threadId+"/messages/"+messageId,t),read("marketDemands/"+thread.demandId,t)]);
 const target=chatTarget(thread,demand,message,uid);
 const when=Date.parse(message?.createdAt||"");
 if(!target||!Number.isFinite(when)||Date.now()-when>600000||when>Date.now()+60000)throw Error("not authorized");
 const profile=await read("chatAlertProfiles/"+target.uid,t);if(!profile)return;
 const devices=env.PUSH_ENABLED==="true"?await list("chatAlertProfiles/"+target.uid+"/devices",t):[];
 for(const device of devices){
  const job="push_"+messageId+"_"+device.id;
  if(!await create("chatDeliveryJobs",job,{kind:"push",createdAt:new Date().toISOString()},t))continue;
  try{await chatPush(device,target.side,t,"chat-"+messageId);}catch{console.error("Chat push failed");}
 }
 if(env.CHAT_EMAIL_ENABLED==="true"&&profile.emailEnabled===true&&env.ZOHO_CHAT_OAUTH_JSON){
  if(await create("chatDeliveryJobs","email_"+messageId,{kind:"email",createdAt:new Date().toISOString()},t)){
   try{await chatEmail(profile,target.side,env);}catch{console.error("Chat email failed");}
  }
 }
}
export {chatTarget,deliverChat,chatEmail,chatPush};
