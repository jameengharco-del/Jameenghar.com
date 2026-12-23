import {recordOwnerActivity,appendOwnerActivity} from "./owner-activity-log.js?v=2";
import {markChatRead,notifyChatRecipient} from "./chat-alerts.js?v=sound-1";
import {collection,doc,getDoc,setDoc,writeBatch,query,where,orderBy,limit,onSnapshot,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {sharesContact} from "./contact-guard.js";
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
export async function openConversation(db,user,lead){
 const id=lead.id+"_"+user.uid, ref=doc(db,"marketConversations",id);
 try{await setDoc(ref,{demandId:lead.id,sellerUid:user.uid,createdAt:serverTimestamp()});}
 catch{const existing=await getDoc(ref);if(!existing.exists())throw new Error("Could not open this conversation. Please retry.");}
 return id;
}
export function mountMarketChat(root,db,user,side,{initialId=null,demandIds=[]}={}){
 if(!document.querySelector('link[data-market-chat-style]')){const link=document.createElement("link");link.rel="stylesheet";link.href="/market-chat.css?v=1";link.dataset.marketChatStyle="1";document.head.append(link);}
 let alive=true,stopMessages=null,selected=initialId,threads=[],blocked=false;
 root.classList.add("market-chat");root.replaceChildren();
 const title=el("h2","JameenGhar Conversations"),note=el("p","Keep discussions here. Phone numbers, email addresses, links and social handles are not allowed. JameenGhar keeps the conversation private.","chat-note");
 const status=el("p","","chat-status");status.setAttribute("role","status");
 const layout=el("div",undefined,"chat-layout"),list=el("div",undefined,"chat-list"),pane=el("div",undefined,"chat-pane");
 layout.append(list,pane);root.append(title,note,status,layout);
 const streams=[];
 const queries=side==="seller"?[query(collection(db,"marketConversations"),where("sellerUid","==",user.uid))]
  :demandIds.map(id=>query(collection(db,"marketConversations"),where("demandId","==",id)));
 const byQuery=new Map();
 queries.forEach((q,i)=>streams.push(onSnapshot(q,snap=>{
  if(!alive)return;byQuery.set(i,snap.docs.map(d=>({id:d.id,...d.data()})));
  threads=[...new Map([...byQuery.values()].flat().map(t=>[t.id,t])).values()].sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  renderList();if(selected&&threads.some(t=>t.id===selected)&&!stopMessages)open(selected);
  else if(!selected&&threads.length)open(threads[0].id);
  else if(!threads.length)pane.replaceChildren(el("p","No conversations yet."));
 },()=>{status.textContent="Conversations could not load. Please try again.";})));
 const stopBlock=onSnapshot(doc(db,"communicationBlocks",user.uid),snap=>{
  blocked=snap.exists();if(blocked)status.textContent="Your messaging is paused after a contact-sharing attempt. Contact JameenGhar support to request a review.";
 },()=>{});
 function renderList(){
  list.replaceChildren();
  for(const t of threads){const b=el("button","Requirement · "+t.demandId.slice(0,6),"chat-thread");b.type="button";b.setAttribute("aria-pressed",String(selected===t.id));b.onclick=()=>open(t.id);list.append(b);}
 }
 function open(id){
  selected=id;recordOwnerActivity(db,user,side,"open_conversation",id);stopMessages?.();renderList();pane.replaceChildren();
  const feed=el("div",undefined,"chat-feed");feed.setAttribute("aria-live","polite");
  const form=el("form",undefined,"chat-compose"),input=el("textarea");input.maxLength=1000;input.rows=3;input.placeholder="Write about the property requirement";input.setAttribute("aria-label","Message");
  const send=el("button","Send securely");send.type="submit";form.append(input,send);pane.append(feed,form);
  stopMessages=onSnapshot(query(collection(db,"marketConversations",id,"messages"),orderBy("createdAt","desc"),limit(100)),snap=>{
   const rows=snap.docs.map(d=>d.data()).reverse();feed.replaceChildren();
   if(document.visibilityState==="visible"&&rows.length&&!snap.metadata.hasPendingWrites)markChatRead(id,rows.at(-1).createdAt?.toMillis?.()||0);
   for(const m of rows){const bubble=el("div",undefined,"chat-bubble"+(m.senderUid===user.uid?" mine":""));bubble.append(el("small",m.senderUid===user.uid?"You":side==="seller"?"Buyer":"Seller"),el("p",m.text));feed.append(bubble);}
   feed.scrollTop=feed.scrollHeight;
  },()=>{status.textContent="This conversation is unavailable.";});
  form.onsubmit=async e=>{
   e.preventDefault();const text=input.value.trim();if(!text||blocked)return;send.disabled=true;
   try{
    if(sharesContact(text)){
     await setDoc(doc(db,"communicationBlocks",user.uid),{reason:"contact_sharing_attempt",createdAt:serverTimestamp()});
     blocked=true;input.value="";status.textContent="Your messaging is paused because the message contained contact details. Contact JameenGhar support for review.";return;
    }
    const message=doc(collection(db,"marketConversations",id,"messages")),batch=writeBatch(db);
    batch.set(message,{senderUid:user.uid,text,createdAt:serverTimestamp()});
    appendOwnerActivity(batch,db,user,side,"send_message",id);await batch.commit();
    void notifyChatRecipient(user,id,message.id);
    input.value="";status.textContent="";
   }catch{status.textContent="Message could not be sent. This conversation may be unavailable.";}
   finally{send.disabled=false;}
  };
 }
 return ()=>{alive=false;streams.forEach(stop=>stop());stopBlock();stopMessages?.();};
}


