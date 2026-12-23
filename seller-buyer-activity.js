import {collection,doc,getDoc,getDocs,query,orderBy,limit,startAfter,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
function el(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
export function mountSellerBuyerActivity(root,db,onCount=()=>{}){
 const heading=el("h2","Seller buying activity"),note=el("p","Verified sellers who also submit a buyer requirement appear here for the Owner.");
 const search=el("input",""),list=el("div",""),more=el("button","Load older activity"),status=el("p","");
 search.type="search";search.placeholder="Search seller or location";search.setAttribute("aria-label","Search seller buying activity");more.type="button";status.setAttribute("role","status");
 root.replaceChildren(heading,note,search,list,more,status);let alive=true,rows=[],last=null,version=0;
 async function loadDetails(docs){
  return Promise.all(docs.map(async s=>{const e=s.data();try{const snap=await getDoc(doc(db,"marketDemands",e.demandId));return {id:s.id,event:e,d:snap.data()};}catch{return {id:s.id,event:e,d:null};}}));
 }
 function render(){
  if(!alive)return;list.replaceChildren();const term=search.value.trim().toLowerCase();
  const visible=rows.filter(({d})=>[d?.creatorName,d?.purpose,d?.propertyType,d?.locationLabel].join(" ").toLowerCase().includes(term));
  for(const {d,event} of visible){const row=el("section","");row.className="workspace-card";row.append(el("h3",d?.creatorName||"Verified seller"),el("p",d?[d.purpose,d.propertyType,d.locationLabel].filter(Boolean).join(" · "):"Requirement unavailable"),el("small",event.createdAt?.toDate?.().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})||"Time unavailable"));list.append(row);}
  if(!visible.length)list.append(el("p","No matching seller buyer activity."));more.hidden=!last;
 }
 const base=()=>query(collection(db,"sellerBuyerEvents"),orderBy("createdAt","desc"));
 const stop=onSnapshot(query(collection(db,"sellerBuyerEvents"),orderBy("createdAt","desc"),limit(25)),async snap=>{
  const v=++version;onCount(snap.size);const head=await loadDetails(snap.docs);if(!alive||v!==version)return;
  const ids=new Set(head.map(x=>x.id));rows=[...head,...rows.filter(x=>!ids.has(x.id)&&x.event.createdAt?.toMillis?.()<(head.at(-1)?.event.createdAt?.toMillis?.()??0))];
  last=head.length===25?(rows.length>25?last:snap.docs.at(-1)):null;render();
 },()=>{status.textContent="Activity could not load. Reopen this tab to retry.";});
 search.oninput=render;
 more.onclick=async()=>{if(!last)return;more.disabled=true;try{const snap=await getDocs(query(base(),startAfter(last),limit(25)));const data=await loadDetails(snap.docs);if(!alive)return;const ids=new Set(rows.map(x=>x.id));rows.push(...data.filter(x=>!ids.has(x.id)));last=snap.size===25?snap.docs.at(-1):null;status.textContent="";render();}catch{status.textContent="Could not load older activity. Try again.";}finally{more.disabled=false;}};
 return ()=>{alive=false;stop();};
}
