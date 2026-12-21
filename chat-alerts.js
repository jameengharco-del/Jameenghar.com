import {collection,doc,query,where,orderBy,limit,onSnapshot,getDoc,setDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getMessaging,getToken,deleteToken,isSupported,onMessage} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-messaging.js";
const endpoint="https://jameenghar-lead-notifier.jameenghar-co.workers.dev";
const config={apiKey:"AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8",authDomain:"jameenghar-ffdfd.firebaseapp.com",projectId:"jameenghar-ffdfd",messagingSenderId:"554797022939",appId:"1:554797022939:web:5abc3fd7e68ea6aeca56fe"};
const readEvent="jgh-chat-read";
export function markChatRead(id,time){
 if(!id||!Number.isFinite(time)||time<=0)return;
 document.dispatchEvent(new CustomEvent(readEvent,{detail:{id,time}}));
}
export async function notifyChatRecipient(user,threadId,messageId){
 try{
  const token=await user.getIdToken();
  await fetch(endpoint+"/chat-message",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
   body:JSON.stringify({threadId,messageId}),keepalive:true,signal:AbortSignal.timeout(8000)});
 }catch{/* The message remains available in the conversation. */}
}
function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function getSeen(key){try{return JSON.parse(localStorage.getItem(key)||"{}");}catch{return {};}}
async function deviceId(token){
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
export function mountChatAlerts({db,user,side,demandIds=[],container,onOpen}){
 const key="jgh-chat-seen-"+user.uid+"-"+side,seen=getSeen(key),latest=new Map(),stops=[],streams=new Map();
 const button=element("button","Messages");button.type="button";button.className="chat-alert-button";
 button.setAttribute("aria-label","Message notifications");
 const badge=element("span","");badge.className="chat-alert-badge";badge.hidden=true;button.append(badge);container.append(button);
 const dialog=element("dialog");dialog.className="chat-alert-dialog";
 const heading=element("h2","Message notifications"),list=element("div"),status=element("p","");
 status.setAttribute("role","status");
 const open=element("button","Open conversations"),enable=element("button","Enable phone / browser alerts"),close=element("button","Close");
 for(const b of [open,enable,close])b.type="button";
 const label=element("label"),email=element("input");email.type="checkbox";email.checked=true;
 label.append(email,document.createTextNode(" Email me about new messages"));
 dialog.append(heading,list,open,enable,label,status,close);document.body.append(dialog);
 let alive=true,messaging=null,deviceRef=null,foregroundStop=null;
 const profile=doc(db,"chatAlertProfiles",user.uid);
 const saveProfile=()=>setDoc(profile,{email:user.email,emailEnabled:email.checked,updatedAt:serverTimestamp()},{merge:true});
 const style=document.querySelector("link[data-chat-alert-style]");
 if(!style){const link=document.createElement("link");link.rel="stylesheet";link.href="/chat-alerts.css?v=1";link.dataset.chatAlertStyle="1";document.head.append(link);}
 // Preserve the account's existing preference across sessions.
 getDoc(profile).then(async snap=>{
  if(snap.exists()){if(alive)email.checked=snap.data().emailEnabled!==false;}
  else if(alive)await saveProfile();
 }).catch(()=>{status.textContent="Email alert preferences could not be saved.";});
 function refresh(){
  const unread=[...latest.entries()].filter(([id,m])=>m.senderUid!==user.uid&&m.time>(seen[id]||0));
  badge.hidden=!unread.length;badge.textContent=String(unread.length);
  button.setAttribute("aria-label","Message notifications, "+unread.length+" unread conversations");
  list.replaceChildren();
  if(!unread.length)list.append(element("p","No unread conversations."));
  for(const [id,m] of unread.sort((a,b)=>b[1].time-a[1].time)){
   const row=element("button",(side==="buyer"?"Seller":"Buyer")+" · "+new Date(m.time).toLocaleString());
   row.type="button";row.onclick=()=>{dialog.close();onOpen(id);};list.append(row);
  }
 }
 const onRead=e=>{const {id,time}=e.detail||{};if(!id||!Number.isFinite(time))return;
  seen[id]=Math.max(seen[id]||0,time);try{localStorage.setItem(key,JSON.stringify(seen));}catch{}refresh();};
 document.addEventListener(readEvent,onRead);
 function listenThread(id){
  if(streams.has(id))return;
  let first=true,lastId="";
  const stop=onSnapshot(query(collection(db,"marketConversations",id,"messages"),orderBy("createdAt","desc"),limit(1)),snap=>{
   if(!alive||snap.metadata.hasPendingWrites)return;
   const d=snap.docs[0],m=d?.data(),time=m?.createdAt?.toMillis?.()||0;
   if(!m||!time){latest.delete(id);refresh();return;}
   if(!first&&!messaging&&d.id!==lastId&&m.senderUid!==user.uid&&NotificationAvailable()&&Notification.permission==="granted"&&document.visibilityState==="visible"){
    try{new Notification("JameenGhar · New message",{body:"Open your dashboard to read it.",tag:"jgh-chat-"+id});}catch{}
   }
   first=false;lastId=d.id;latest.set(id,{senderUid:m.senderUid,time});refresh();
  },()=>{});
  streams.set(id,stop);
 }
 function NotificationAvailable(){return "Notification" in window;}
 const qs=side==="seller"?[query(collection(db,"marketConversations"),where("sellerUid","==",user.uid))]:
  demandIds.map(id=>query(collection(db,"marketConversations"),where("demandId","==",id)));
 const byQuery=new Map();
 qs.forEach((q,i)=>stops.push(onSnapshot(q,snap=>{
  byQuery.set(i,snap.docs.map(d=>d.id));
  const ids=new Set([...byQuery.values()].flat());
  for(const id of ids)listenThread(id);
  for(const [id,stop] of streams)if(!ids.has(id)){stop();streams.delete(id);latest.delete(id);}
  refresh();
 },()=>{status.textContent="Message alerts could not load."; })));
 button.onclick=()=>{
  dialog.showModal();
  fetch(endpoint+"/config").then(async r=>{
   const c=r.ok?await r.json():null;
   if(!c)status.textContent="Phone and email delivery require server setup.";
   else if(!c.chatEmailEnabled)status.textContent="Email delivery is not configured yet.";
  }).catch(()=>{status.textContent="Delivery status could not be checked.";});
 };close.onclick=()=>dialog.close();
 open.onclick=()=>{dialog.close();onOpen(null);};
 email.onchange=async()=>{try{await saveProfile();status.textContent="Email preference saved.";}catch{status.textContent="Could not save email preference.";email.checked=!email.checked;}};
 enable.onclick=async()=>{try{
  if(!NotificationAvailable()||!("serviceWorker" in navigator))throw Error("This browser does not support background alerts.");
  const permission=await Notification.requestPermission();if(permission!=="granted")throw Error("Browser permission was not granted.");
  if(!await isSupported())throw Error("This browser does not support background alerts.");
  const r=await fetch(endpoint+"/config");if(!r.ok)throw Error("Background alerts are not configured on the server yet.");
  const {vapidKey}=await r.json();if(!vapidKey)throw Error("Background alerts are not configured yet.");
  const app=getApps().find(a=>a.name==="chat-push")||initializeApp(config,"chat-push");
  messaging=getMessaging(app);
  const reg=await navigator.serviceWorker.register("/chat-push-sw.js",{scope:"/chat-push/"});
  const token=await getToken(messaging,{vapidKey,serviceWorkerRegistration:reg});if(!token)throw Error("Could not register this device.");
  deviceRef=doc(db,"chatAlertProfiles",user.uid,"devices",await deviceId(token));
  await setDoc(deviceRef,{token,side,updatedAt:serverTimestamp()});
  foregroundStop?.();foregroundStop=onMessage(messaging,payload=>{
   reg.showNotification("JameenGhar · New message",{body:"Open your dashboard to read it.",tag:payload.data?.tag||"jgh-chat"});
  });
  status.textContent="Background alerts enabled on this device.";
 }catch(e){status.textContent=e.message||"Could not enable alerts.";}};
 return ()=>{alive=false;stops.forEach(s=>s());streams.forEach(s=>s());foregroundStop?.();document.removeEventListener(readEvent,onRead);button.remove();dialog.remove();};
}
