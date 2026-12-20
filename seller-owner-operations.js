import {collection,doc,onSnapshot,addDoc,serverTimestamp,query,orderBy} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
export function mountSellerOwnerOperations(db,container){
 const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
 const drafts=make("div","Loading private drafts…"),roles=make("div","Loading declared roles…");
 container.append(make("h2","Unpublished Listings"),make("p","Private drafts saved with consent, shown by the name entered by each seller. Media and proof must be selected again."),drafts,make("h2","Seller identification · Owner only"),roles);
 const showDate=t=>t?.toDate?.().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})||"Time unavailable";
 const stopDrafts=onSnapshot(query(collection(db,"sellerListingDrafts"),orderBy("updatedAt","desc")),snap=>{
  drafts.replaceChildren();
  if(snap.empty){drafts.textContent="No saved unfinished listings.";return;}
  const byName=[...snap.docs].sort((a,b)=>(a.data().sellerName||"").localeCompare(b.data().sellerName||"","en-IN",{sensitivity:"base"}) || (b.data().updatedAt?.toMillis?.()||0)-(a.data().updatedAt?.toMillis?.()||0));
  for(const s of byName){
   const d=s.data(),card=make("section","");card.className="notice";
   card.append(make("strong","Unpublished by "+(d.sellerName||"Name not entered")),make("p","Mobile: "+(d.contactMobile||"Not provided")+" · "+(d.listerType||"Role not selected")+" · "+showDate(d.updatedAt)));
   for(const [k,label] of [["title","Title"],["transactionType","Transaction"],["propertyType","Type"],["city","City"],["locality","Locality"],["askingPrice","Price"],["area","Area"],["areaUnit","Unit"],["plotLength","Length"],["plotWidth","Width"],["dimensionUnit","Dimension unit"],["facing","Facing"],["roadWidth","Road width"],["mapPin","Private pin"]]){
    if(d[k])card.append(make("p",label+": "+d[k]));
   }
   const b=make("button","Send in-app resume reminder");b.type="button";b.disabled=d.remindersEnabled!==true;
   const result=make("p",d.remindersEnabled?"":"Reminders not allowed by this account.");
   b.onclick=async()=>{b.disabled=true;try{await addDoc(collection(db,"sellerInbox",s.id,"items"),{type:"resume_listing",createdAt:serverTimestamp()});result.textContent="In-app reminder sent.";}catch{result.textContent="Could not send reminder.";b.disabled=false;}};
   card.append(b,result);drafts.append(card);
  }
 },()=>{drafts.textContent="Could not load private drafts.";});
 const stopRoles=onSnapshot(collection(db,"sellerIdentity"),snap=>{
  roles.replaceChildren();
  if(snap.empty){roles.textContent="No declared seller roles yet.";return;}
  for(const s of snap.docs){const d=s.data();roles.append(make("p",(d.displayName||d.email||s.id)+" · "+(d.role==="broker"?"Property broker":"Property owner")+" · Declared role"));}
 },()=>{roles.textContent="Could not load seller identification.";});
 return ()=>{stopDrafts();stopRoles();};
}
