import {collection,onSnapshot,addDoc,serverTimestamp,query,orderBy,limit,startAfter,getDocs} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
export function mountSellerOwnerOperations(db,container){
 const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
 container.replaceChildren();container.append(make("h2","Drafts & Seller Roles"),make("p","Private Owner workspace. Draft contact details and locations are available only here."));
 const nav=make("nav",""),draftButton=make("button","Unpublished listings"),roleButton=make("button","Seller roles"),search=make("input",""),drafts=make("div",""),roles=make("div","");
 nav.className="oc-shortcuts";for(const b of [draftButton,roleButton]){b.type="button";b.className="oc-action";nav.append(b);}
 search.type="search";search.placeholder="Search by name or role";search.setAttribute("aria-label","Search drafts and roles");
 container.append(nav,search,drafts,roles);let active="drafts",draftRows=[],roleRows=[],last=null,alive=true;
 const more=make("button","Load older drafts");more.type="button";more.className="oc-action";container.append(more);
 const showDate=t=>t?.toDate?.().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})||"Time unavailable";
 const matches=d=>[d.sellerName,d.displayName,d.email,d.listerType,d.role,d.title,d.locality].join(" ").toLowerCase().includes(search.value.trim().toLowerCase());
 function render(){
  drafts.hidden=active!=="drafts";roles.hidden=active!=="roles";more.hidden=active!=="drafts"||!last;
  draftButton.setAttribute("aria-pressed",String(active==="drafts"));roleButton.setAttribute("aria-pressed",String(active==="roles"));
  drafts.replaceChildren();roles.replaceChildren();
  for(const s of draftRows.filter(s=>matches(s.data())).sort((a,b)=>(a.data().sellerName||"").localeCompare(b.data().sellerName||"","en-IN",{sensitivity:"base"})||(b.data().updatedAt?.toMillis?.()||0)-(a.data().updatedAt?.toMillis?.()||0))){
   const d=s.data(),card=make("details","");card.className="notice";
   card.append(make("summary","Unpublished by "+(d.sellerName||"Name not entered")+" · "+showDate(d.updatedAt)));
   card.append(make("p","Mobile: "+(d.contactMobile||"Not provided")+" · "+(d.listerType||"Role not selected")));
   for(const [k,label] of [["title","Title"],["transactionType","Transaction"],["propertyType","Type"],["city","City"],["locality","Locality"],["askingPrice","Price"],["area","Area"],["areaUnit","Unit"],["plotLength","Length"],["plotWidth","Width"],["dimensionUnit","Dimension unit"],["facing","Facing"],["roadWidth","Road width"],["mapPin","Private pin"]])
    if(d[k])card.append(make("p",label+": "+d[k]));
   const b=make("button","Send in-app resume reminder"),result=make("p",d.remindersEnabled?"":"Reminders not allowed by this account.");b.type="button";b.disabled=d.remindersEnabled!==true;
   b.onclick=async()=>{b.disabled=true;try{await addDoc(collection(db,"sellerInbox",s.id,"items"),{type:"resume_listing",createdAt:serverTimestamp()});result.textContent="In-app reminder sent.";}catch{result.textContent="Could not send reminder.";b.disabled=false;}};
   card.append(b,result);drafts.append(card);
  }
  if(!drafts.childNodes.length)drafts.append(make("p","No matching saved drafts."));
  for(const s of roleRows.filter(s=>matches(s.data()))){const d=s.data();roles.append(make("p",(d.displayName||d.email||s.id)+" · "+(d.role==="broker"?"Property broker":"Property owner")+" · Declared role"));}
  if(!roles.childNodes.length)roles.append(make("p","No matching declared roles."));
 }
 draftButton.onclick=()=>{active="drafts";render();};roleButton.onclick=()=>{active="roles";render();};search.oninput=render;
 const q=query(collection(db,"sellerListingDrafts"),orderBy("updatedAt","desc"),limit(50));
 const stopDrafts=onSnapshot(q,s=>{const head=s.docs,ids=new Set(head.map(d=>d.id));draftRows=[...head,...draftRows.filter(d=>!ids.has(d.id)&&d.data().updatedAt?.toMillis?.()<(head.at(-1)?.data().updatedAt?.toMillis?.()??0))];last=head.length===50?(draftRows.at(-1)||null):null;render();},
  ()=>{drafts.replaceChildren(make("p","Could not load private drafts."));});
 const stopRoles=onSnapshot(collection(db,"sellerIdentity"),s=>{roleRows=s.docs;render();},()=>{roles.replaceChildren(make("p","Could not load seller identification."));});
 more.onclick=async()=>{if(!last)return;more.disabled=true;try{const s=await getDocs(query(collection(db,"sellerListingDrafts"),orderBy("updatedAt","desc"),startAfter(last),limit(50)));if(!alive)return;const ids=new Set(draftRows.map(d=>d.id));draftRows.push(...s.docs.filter(d=>!ids.has(d.id)));last=s.size===50?s.docs.at(-1):null;render();}catch{more.textContent="Retry loading older drafts";}finally{more.disabled=false;}};
 return ()=>{alive=false;stopDrafts();stopRoles();};
}
