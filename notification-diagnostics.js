import {getApps,initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getMessaging,getToken,isSupported,onMessage} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-messaging.js";
import {doc,setDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
const endpoint="https://jameenghar-lead-notifier.jameenghar-co.workers.dev";
const owner="P46WrdzpVWVHVC4t6vqIOYcZfxC3";
export function mountNotificationDiagnostics(auth,db,root){
 if(auth.currentUser?.uid!==owner||root.querySelector("#notificationDiagnostics"))return;
 const panel=document.createElement("section");panel.id="notificationDiagnostics";
 panel.style.cssText="padding:18px;margin:16px 0;border:1px solid #f97316;border-radius:12px;background:#fff7ed;color:#292524";
 const title=document.createElement("h3");title.textContent="Notification delivery test";
 const note=document.createElement("p");note.textContent="Send a test email and push to your Owner account only.";
 const enable=document.createElement("button");enable.textContent="Enable this device";
 const test=document.createElement("button");test.textContent="Send test to myself";
 for(const b of [enable,test]){b.type="button";b.style.cssText="margin:4px;padding:9px 14px;border:1px solid #c2410c;border-radius:7px;cursor:pointer";}
 const status=document.createElement("p");status.setAttribute("role","status");
 panel.append(title,note,enable,test,status);root.prepend(panel);
 let messaging,registration,stop;
 async function setup(){
  if(!("serviceWorker" in navigator)||!("Notification" in window)||!await isSupported())throw Error("Browser push is unavailable.");
  const app=getApps().find(a=>a.name==="chat-push")||initializeApp(getApps()[0].options,"chat-push");
  messaging=getMessaging(app);
  registration=await navigator.serviceWorker.register("/chat-push-sw.js",{scope:"/chat-push/"});
  stop?.();stop=onMessage(messaging,payload=>{
   registration.showNotification(payload.data?.tag==="jgh-diagnostic"?"JameenGhar · Test notification":"JameenGhar · New message",
    {body:payload.data?.tag==="jgh-diagnostic"?"Your notification test arrived.":"Open your dashboard to read it.",tag:payload.data?.tag||"jgh-chat"});
  });
 }
 enable.onclick=async()=>{try{
  const permission=await Notification.requestPermission();if(permission!=="granted")throw Error("Notification permission was not granted.");
  await setup();const r=await fetch(endpoint+"/config");if(!r.ok)throw Error("Push configuration unavailable.");
  const config=await r.json();const token=await getToken(messaging,{vapidKey:config.vapidKey,serviceWorkerRegistration:registration});
  if(!token)throw Error("Device registration failed.");
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  const id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
  await setDoc(doc(db,"chatAlertProfiles",auth.currentUser.uid,"devices",id),{token,side:"buyer",updatedAt:serverTimestamp()});
  status.textContent="This device is registered. Send a test now.";
 }catch(e){status.textContent=e.message||"Device registration failed."; }};
 test.onclick=async()=>{test.disabled=true;try{
  if("Notification" in window&&Notification.permission==="granted")try{await setup();}catch{}
  const token=await auth.currentUser.getIdToken();
  const r=await fetch(endpoint+"/notification-test",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:"{}"});
  const result=await r.json();if(!r.ok)throw Error(result.error||"Test unavailable.");
  status.textContent="Email: "+(result.emailAccepted?"provider accepted":"failed")+" · Push: "+result.pushAccepted+" accepted / "+result.registeredDevices+" registered. "+(result.errors||[]).join("; ")+" Check your inbox and device.";
 }catch(e){status.textContent=e.message||"Test failed.";}finally{test.disabled=false;}};
}
