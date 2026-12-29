import {recordOwnerActivity} from "./owner-activity-log.js?v=2";
import {parseGoogleMapsPin} from "./property-location.js?v=2";
import {doc,getDoc,setDoc,deleteDoc,onSnapshot,serverTimestamp,collection,query,orderBy,limit} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

const fields=["sellerName","contactMobile","listerType","title","transactionType","propertyType","city","locality","askingPrice","area","areaUnit","plotLength","plotWidth","dimensionUnit","facing","roadWidth","mapPin"];
export function startSellerListingDraft(db,user,form){
 const status=form.querySelector("#draftStatus");
 const ref=doc(db,"sellerListingDrafts",user.uid);
 let separate=false,other,timer,stopped=false,ready=false,exists=false,paused=false,dirty=false,queue=Promise.resolve();
 const tell=s=>{if(!stopped)status.textContent=s;};
 function values(){
  return Object.fromEntries(fields.map(k=>[k,String(form.elements[k]?.value||"").trim().slice(0,k==="mapPin"?500:120)]));
 }
 function save(){
  if(stopped||paused||!ready)return;
  const data=values();
  if(data.contactMobile&&!/^[6-9][0-9]{9}$/.test(data.contactMobile)){tell("Enter a 10-digit Indian mobile number or leave it blank.");return;}

  queue=queue.catch(()=>{}).then(async()=>{
   if(stopped||paused)return;
   await setDoc(ref,{...data,status:"draft",updatedAt:serverTimestamp(),...(!exists?{remindersEnabled:true,createdAt:serverTimestamp()}:{})},{merge:true});
   if(!exists)recordOwnerActivity(db,user,"seller","draft_saved");
   exists=true;tell("Private draft saved for you and the JameenGhar Owner.");
  }).catch(()=>tell("Draft could not be saved. Please retry."));
 }
 function change(){if(separate)return;dirty=true;clearTimeout(timer);if(ready&&!paused){tell("Saving private draft…");timer=setTimeout(save,1200);}}
 async function load(){
  try{
   const snap=await getDoc(ref);if(stopped)return;
   exists=snap.exists();
   if(exists){const d=snap.data();for(const k of fields){const el=form.elements[k];if(el&&typeof d[k]==="string")el.value=d[k];}
    if(parseGoogleMapsPin(d.mapPin||"")){const a=document.getElementById("openGooglePin");a.href=d.mapPin;a.hidden=false;}
    other=document.createElement("button");other.type="button";other.className="outline";other.textContent="Start another listing · keep saved draft";
    other.onclick=async()=>{
     if(dirty){tell("Reopen your saved draft before starting another listing to avoid losing changes.");return}
     other.disabled=true;clearTimeout(timer);
     separate=true;paused=true;form.reset();form.elements.mapPin.value="";
     form.dispatchEvent(new Event("separate-listing"));
     other.hidden=true;tell("Separate listing · auto-save off. Your previous draft is preserved. Submit before leaving.");
    };
    status.after(other);
    tell("Private draft restored. Add property photos and video before submitting. Document proof is optional.");
   }
   ready=true;if(dirty)change();
  }catch{tell("Private draft could not be loaded. Reload to retry.");}
 }
 form.addEventListener("input",change);form.addEventListener("change",change);

 const loaded=load();
 const stopNotice=onSnapshot(query(collection(db,"sellerInbox",user.uid,"items"),orderBy("createdAt","desc"),limit(10)),snap=>{
  const box=document.getElementById("sellerInboxNotice");if(!box)return;
  const reminder=snap.docs.find(s=>s.data().type==="resume_listing");
  box.hidden=!reminder;if(reminder)box.textContent="JameenGhar reminder: Your saved property draft is ready to continue. Open Post Property to resume.";
 },()=>{});
 return {
  ready:loaded,
  async complete(){if(separate)return;paused=true;clearTimeout(timer);await queue.catch(()=>{});if(exists){await deleteDoc(ref);exists=false;}dirty=false;paused=false;tell("");},
  stop(){other?.remove();stopped=true;clearTimeout(timer);form.removeEventListener("input",change);form.removeEventListener("change",change);stopNotice();}
 };
}





