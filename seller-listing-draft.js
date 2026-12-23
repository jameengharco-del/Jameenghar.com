import {parseGoogleMapsPin} from "./property-location.js?v=2";
import {doc,getDoc,setDoc,deleteDoc,onSnapshot,serverTimestamp,collection,query,orderBy,limit} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

const fields=["sellerName","contactMobile","listerType","title","transactionType","propertyType","city","locality","askingPrice","area","areaUnit","plotLength","plotWidth","dimensionUnit","facing","roadWidth","mapPin"];
export function startSellerListingDraft(db,user,form){
 const consent=form.querySelector("#saveListingDraft"),reminders=form.querySelector("#draftReminders"),status=form.querySelector("#draftStatus");
 const ref=doc(db,"sellerListingDrafts",user.uid);
 let timer,stopped=false,ready=false,exists=false,paused=false,queue=Promise.resolve();
 const tell=s=>{if(!stopped)status.textContent=s;};
 function values(){
  return Object.fromEntries(fields.map(k=>[k,String(form.elements[k]?.value||"").trim().slice(0,k==="mapPin"?500:120)]));
 }
 function save(){
  if(stopped||paused||!ready||!consent.checked)return;
  const data=values();
  if(data.contactMobile&&!/^[6-9][0-9]{9}$/.test(data.contactMobile)){tell("Enter a 10-digit Indian mobile number or leave it blank.");return;}
  const reminderConsent=reminders.checked;
  queue=queue.catch(()=>{}).then(async()=>{
   if(stopped||paused||!consent.checked)return;
   await setDoc(ref,{...data,remindersEnabled:reminderConsent,status:"draft",updatedAt:serverTimestamp(),...(!exists?{createdAt:serverTimestamp()}:{})},{merge:true});
   exists=true;tell("Private draft saved for you and the JameenGhar Owner.");
  }).catch(()=>tell("Draft could not be saved. Please retry."));
 }
 function change(){clearTimeout(timer);if(consent.checked){tell("Saving private draft…");timer=setTimeout(save,1200);}}
 async function toggle(){
  clearTimeout(timer);
  if(!consent.checked){
   reminders.checked=false;reminders.disabled=true;paused=true;
   queue=queue.catch(()=>{}).then(()=>deleteDoc(ref)).then(()=>{exists=false;paused=false;tell("Private draft removed.");}).catch(()=>{paused=false;tell("Could not remove the draft. Please retry.");});
  }else{reminders.disabled=false;paused=false;change();}
 }
 async function load(){
  try{
   const snap=await getDoc(ref);if(stopped)return;
   exists=snap.exists();
   if(exists){const d=snap.data();for(const k of fields){const el=form.elements[k];if(el&&typeof d[k]==="string")el.value=d[k];}
    consent.checked=true;reminders.disabled=false;reminders.checked=d.remindersEnabled===true;
    if(parseGoogleMapsPin(d.mapPin||"")){const a=document.getElementById("openGooglePin");a.href=d.mapPin;a.hidden=false;}
    tell("Private draft restored. Add property photos and video before submitting. Document proof is optional.");
   }
  }catch{tell("Private draft could not be loaded.");}
  ready=true;
 }
 form.addEventListener("input",change);form.addEventListener("change",change);
 consent.addEventListener("change",toggle);reminders.addEventListener("change",change);
 const loaded=load();
 const stopNotice=onSnapshot(query(collection(db,"sellerInbox",user.uid,"items"),orderBy("createdAt","desc"),limit(10)),snap=>{
  const box=document.getElementById("sellerInboxNotice");if(!box)return;
  const reminder=snap.docs.find(s=>s.data().type==="resume_listing");
  box.hidden=!reminder;if(reminder)box.textContent="JameenGhar reminder: Your saved property draft is ready to continue. Open Post Property to resume.";
 },()=>{});
 return {
  ready:loaded,
  async complete(){paused=true;clearTimeout(timer);await queue.catch(()=>{});if(exists){await deleteDoc(ref);exists=false;}consent.checked=false;reminders.checked=false;reminders.disabled=true;paused=false;tell("");},
  stop(){stopped=true;clearTimeout(timer);form.removeEventListener("input",change);form.removeEventListener("change",change);consent.removeEventListener("change",toggle);reminders.removeEventListener("change",change);stopNotice();}
 };
}


