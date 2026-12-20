import {enableSellerPush,disableSellerPush,hasSellerPush,sellerPushConfigured} from "./seller-push.js?v=2";
import {doc,getDoc,setDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
export async function mountSellerAlertPreferences(db,user,container){
 const box=document.createElement("section");box.className="panel";
 const title=document.createElement("h3");title.textContent="Lead alerts";
 const description=document.createElement("p");description.className="muted";description.textContent="Choose your role. Brokers receive new lead alerts and property owners receive matching alerts on this device when background notifications are configured. Browser permission is required.";
 const role=document.createElement("select");role.setAttribute("aria-label","Your seller role");
 for(const [v,l] of [["","Choose role"],["owner","Property owner"],["broker","Property broker"]]){const o=document.createElement("option");o.value=v;o.textContent=l;role.append(o);}
 const btn=document.createElement("button");btn.type="button";btn.textContent="Enable browser alerts";
 const save=document.createElement("button");save.type="button";save.textContent="Save role";
 const off=document.createElement("button");off.type="button";off.textContent="Turn off alerts";
 const status=document.createElement("p");status.className="hint";status.setAttribute("role","status");
 box.append(title,description,role,save,btn,off,status);container.append(box);
 const ref=doc(db,"sellerIdentity",user.uid);let enabled=false,chosen="";
 try{const s=await getDoc(ref);if(s.exists()){chosen=s.data().role;enabled=s.data().alertsEnabled===true;role.value=chosen;status.textContent=enabled?"Alerts enabled.":"Alerts off.";}}catch{status.textContent="Could not load alert preferences.";}
 async function store(on){if(!["owner","broker"].includes(role.value)){status.textContent="Choose a role first.";return;}
  await setDoc(ref,{role:role.value,alertsEnabled:on,email:user.email,updatedAt:serverTimestamp()},{merge:true});chosen=role.value;enabled=on;
 }
 save.onclick=async()=>{try{await store(enabled);if(chosen)status.textContent="Role saved privately for the Owner.";}catch{status.textContent="Could not save role.";}};
 btn.onclick=async()=>{try{
  if(!["owner","broker"].includes(role.value)){status.textContent="Choose a role first.";return;}
  if(!await sellerPushConfigured()){status.textContent="Background notifications are not configured yet.";return;}
  if(!("Notification" in window)){status.textContent="This browser does not support notifications.";return;}
  const permission=await Notification.requestPermission();
  if(permission!=="granted"){status.textContent="Browser permission was not granted.";return;}
  await enableSellerPush(db,user.uid);await store(true);status.textContent="Background alerts enabled on this device.";
 }catch(error){status.textContent=error.message||"Could not enable alerts.";}};
 off.onclick=async()=>{try{if(!chosen){status.textContent="No alerts enabled.";return;}role.value=chosen;await store(false);await disableSellerPush(db,user.uid);status.textContent="Alerts turned off.";}catch{status.textContent="Could not turn off alerts.";}};
 return {async notify(d,isMatch){
  if(hasSellerPush()||!enabled||!("Notification" in window)||Notification.permission!=="granted"||(chosen!=="broker"&&!isMatch))return;
  const options={body:"A new verified requirement is available in Leads Universe.",tag:"jgh-lead-"+d.id,icon:"/favicon.ico"};
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification("JameenGhar · New lead",options);else new Notification("JameenGhar · New lead",options);}catch{}
 }};
}
