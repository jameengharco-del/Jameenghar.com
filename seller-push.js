import {initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getMessaging,getToken,deleteToken,onMessage,isSupported} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-messaging.js";
import {doc,setDoc,deleteDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
// Set only after the private notifier has been deployed and verified.
const endpoint="https://jameenghar-lead-notifier.jameenghar-co.workers.dev";
const config={apiKey:"AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8",authDomain:"jameenghar-ffdfd.firebaseapp.com",projectId:"jameenghar-ffdfd",messagingSenderId:"554797022939",appId:"1:554797022939:web:5abc3fd7e68ea6aeca56fe"};
async function tokenId(token){const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("");}
let client=null;
export async function sellerPushConfigured(){if(!endpoint)return false;try{const r=await fetch(endpoint+"/config");return r.ok&&!!(await r.json()).vapidKey;}catch{return false;}}
export async function enableSellerPush(db,uid){
 if(!endpoint)throw Error("Background notifications are not configured yet.");
 if(!("serviceWorker" in navigator)||!await isSupported())throw Error("Background notifications are unavailable on this browser.");
 const r=await fetch(endpoint+"/config");if(!r.ok)throw Error("Background notification service is not configured.");
 const {vapidKey}=await r.json();if(!vapidKey)throw Error("Background notification service is not configured.");
 const messaging=getMessaging(initializeApp(config,"seller-push"));
 const registration=await navigator.serviceWorker.register("/seller-push-sw.js",{scope:"/seller-push/"});
 const token=await getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});
 if(!token)throw Error("Could not register this device.");
 const id=await tokenId(token);
 await setDoc(doc(db,"sellerPush",uid,"devices",id),{token,updatedAt:serverTimestamp()});
 client={messaging,registration,id,uid};
 onMessage(messaging,payload=>{
  const n=payload.notification;if(n)registration.showNotification(n.title||"JameenGhar",{body:n.body||"A new update is available.",tag:payload.data?.tag||"jameenghar"});
 });
}
export async function disableSellerPush(db,uid){
 if(!client||client.uid!==uid)return;
 const {messaging,id}=client;await deleteDoc(doc(db,"sellerPush",uid,"devices",id));await deleteToken(messaging);client=null;
}
export function hasSellerPush(){return !!client;}
export async function announceLead(user,id){
 if(!endpoint||!user||!id)return;
 try{const token=await user.getIdToken();await fetch(endpoint+"/new-lead",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({id}),keepalive:true,signal:AbortSignal.timeout(5000)});}catch{}
}
