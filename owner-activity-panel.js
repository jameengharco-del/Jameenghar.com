import {collection,doc,getDoc,getDocs,query,where,orderBy,limit,startAfter,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {ACTIVITY_LABELS} from "./owner-activity-types.js";

const SOURCES=[
 ["ownerActivity","createdAt"],["marketDemands","createdAt"],["marketplaceProperties","updatedAt"],
 ["sellerListingDrafts","updatedAt"],["sellerIdentity","updatedAt"],["marketConversations","createdAt"],["socialPublishing","updatedAt"],["sellerBuyerEvents","createdAt"]
];
const PAGE=25;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function date(t){return t?.toDate?.().toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";}
function millis(t){return t?.toMillis?.()||0;}
function safeText(v){return String(v||"").replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:\+?\d[ \t().-]*){7,}/g,"[hidden]").slice(0,180);}
function normalize(source,id,d){
 const base={key:source+"/"+id,id,time:source==="sellerListingDrafts"||source==="sellerIdentity"||source==="marketplaceProperties"||source==="socialPublishing"?d.updatedAt||d.createdAt:d.createdAt,side:"seller",actor:d.actorUid||d.creatorUid||d.createdBy||"",name:d.creatorName||d.sellerName||d.displayName||"",target:"",category:"Records",detail:""};
 switch(source){
  case "ownerActivity":return {...base,side:d.side,title:ACTIVITY_LABELS[d.action]||"Dashboard activity",target:d.targetId||"",category:"Dashboard activity",detail:d.action==="open_section"?d.targetId:"Client activity signal"};
  case "marketDemands":return {...base,side:d.source==="crm"?"crm":"buyer",title:"Requirement created",target:id,category:"Requirements",detail:[d.purpose,d.propertyType,d.locationLabel].filter(Boolean).join(" · ")};
  case "marketplaceProperties":return {...base,title:"Property · "+(d.status||"submitted"),target:id,category:"Listings",detail:d.title||"",privateId:d.proofDocumentId||""};
  case "sellerListingDrafts":return {...base,actor:id,title:"Unpublished listing draft",target:id,category:"Drafts",detail:[d.title,d.locality].filter(Boolean).join(" · ")};
  case "sellerIdentity":return {...base,actor:id,title:"Seller role updated",target:id,category:"Accounts",detail:d.role==="broker"?"Property broker":"Property owner"};
  case "marketConversations":return {...base,actor:d.sellerUid,title:"Conversation opened",target:id,category:"Conversations",detail:"Requirement · "+(d.demandId||"")};
  case "socialPublishing":return {...base,title:"Social delivery · "+(d.status||d.productionStatus||"pending"),target:d.propertyId||id,category:"Publishing",detail:d.propertyTitle||""};
  case "sellerBuyerEvents":return {...base,actor:d.sellerUid,side:"seller",title:"Seller buying requirement",target:d.demandId||id,category:"Requirements",detail:"Seller also submitted a buyer requirement"};
 }
}
export function mountOwnerActivity(root,db){
 if(!document.querySelector("link[data-owner-activity-style]")){
  const css=el("link");css.rel="stylesheet";css.href="./owner-activity.css?v=1";css.dataset.ownerActivityStyle="1";document.head.append(css);
 }
 let alive=true,rows=new Map(),live=new Map(),older=new Map(),cursors=new Map(),more=new Map(),errors=new Set(),names=new Map(),privateNames=new Map(),stops=[],pendingNames=new Set(),renderTimer;
 root.replaceChildren();root.classList.add("owner-activity");
 const title=el("h2","Buyer & Seller Activity"),intro=el("p","Review recorded actions and current records in one place. Private messages, contact details and exact pins are excluded. Earlier device-only actions may be unavailable.");
 const stats=el("div",undefined,"oa-stats"),controls=el("div",undefined,"oa-controls"),search=el("input"),side=el("select"),category=el("select"),status=el("p"),list=el("div",undefined,"oa-list"),load=el("button","Load older activity");
 search.type="search";search.placeholder="Search name, activity or record";search.setAttribute("aria-label","Search loaded activity");
 side.setAttribute("aria-label","Filter account type");category.setAttribute("aria-label","Filter activity type");
 for(const [v,t] of [["all","All accounts"],["buyer","Buyers"],["seller","Sellers"],["crm","CRM"]]){const o=el("option",t);o.value=v;side.append(o);}
 for(const [v,t] of [["all","All activity"],...["Dashboard activity","Requirements","Listings","Drafts","Accounts","Conversations","Publishing"].map(x=>[x,x])]){const o=el("option",t);o.value=v;category.append(o);}
 controls.append(search,side,category);status.setAttribute("role","status");load.type="button";load.className="oa-load";
 root.append(title,intro,stats,controls,status,list,load);
 function schedule(){if(!alive)return;clearTimeout(renderTimer);renderTimer=setTimeout(render,80);}
 async function resolveName(row){
  if(row.name&&row.actor)names.set(row.actor,row.name);
  if(row.privateId&&!row.actor&&privateNames.has(row.privateId)){const d=privateNames.get(row.privateId);row.actor=d.actor;row.name=d.name;}
  if(row.privateId&&!row.actor&&!pendingNames.has("p:"+row.privateId)){
   pendingNames.add("p:"+row.privateId);
   try{const s=await getDoc(doc(db,"marketplacePrivate",row.privateId));if(s.exists()){const d=s.data();row.actor=d.createdBy||"";row.name=d.createdByName||"";privateNames.set(row.privateId,{actor:row.actor,name:row.name});if(row.actor&&row.name)names.set(row.actor,row.name);schedule();}}catch{}
  }
  const uid=row.actor;if(!uid||names.has(uid)||pendingNames.has(uid))return;
  pendingNames.add(uid);
  try{const [seller,profile]=await Promise.allSettled([getDoc(doc(db,"sellerIdentity",uid)),getDoc(doc(db,"users",uid))]);
   const a=seller.status==="fulfilled"&&seller.value.exists()?seller.value.data():{},b=profile.status==="fulfilled"&&profile.value.exists()?profile.value.data():{};
   let name=a.displayName||b.name||"";
   if(!name){try{const q=await getDocs(query(collection(db,"marketDemands"),where("creatorUid","==",uid),limit(1)));name=q.docs[0]?.data().creatorName||"";}catch{}}
   names.set(uid,name);schedule();
  }catch{names.set(uid,"");}
 }
 function rebuild(){
  rows=new Map([...older.values(),...live.values()].flatMap(m=>[...m]).map(([k,v])=>[k,v]));
  for(const r of rows.values()){if(r.name&&r.actor)names.set(r.actor,r.name);}
  schedule();
 }
 function render(){
  if(!alive)return;
  const all=[...rows.values()].sort((a,b)=>millis(b.time)-millis(a.time));
  const q=search.value.trim().toLowerCase(),filtered=all.filter(r=>(side.value==="all"||r.side===side.value)&&(category.value==="all"||r.category===category.value)&&(!q||[r.name,names.get(r.actor),r.actor,r.title,r.detail,r.target].join(" ").toLowerCase().includes(q)));
  stats.replaceChildren();
  for(const [label,n] of [["Loaded activity",all.length],["Buyer records",all.filter(r=>r.side==="buyer").length],["Seller records",all.filter(r=>r.side==="seller").length]]){const box=el("div",undefined,"oa-stat");box.append(el("strong",String(n)),el("span",label));stats.append(box);}
  status.textContent=(errors.size?"Some sources could not load: "+[...errors].join(", ")+". ":"")+"Showing "+filtered.length+" of "+all.length+" loaded records. Times are IST.";
  list.replaceChildren();
  if(!filtered.length)list.append(el("p","No matching activity in the loaded records."));
  for(const r of filtered){
   const card=el("article",undefined,"oa-card"),line=el("div",undefined,"oa-line"),person=r.name||names.get(r.actor)||(r.actor?"Account · "+r.actor.slice(0,8):"Account unavailable");
   line.append(el("span",r.side==="buyer"?"Buyer":r.side==="crm"?"CRM":"Seller","oa-badge"),el("strong",r.title));
   card.append(line,el("p",person+" · "+(millis(r.time)?date(r.time):"Time unavailable")));
   if(r.detail)card.append(el("p",safeText(r.detail)));
   if(r.target)card.append(el("small","Reference · "+r.target));
   list.append(card);
  }
  // Resolve identities only for visible rows, avoiding a full account scan.
  for(const r of filtered.slice(0,50))if(r.actor||r.privateId)void resolveName(r);
  load.hidden=![...more.values()].some(Boolean);
 }
 for(const [source,field] of SOURCES){
  const base=query(collection(db,source),orderBy(field,"desc"),limit(PAGE));
  const stop=onSnapshot(base,snap=>{
   const m=new Map();for(const s of snap.docs){const row=normalize(source,s.id,s.data());if(row)m.set(row.key,row);}
   live.set(source,m);
   if(!cursors.has(source)||!older.has(source)){cursors.set(source,snap.docs.at(-1)||null);more.set(source,snap.size===PAGE);}
   errors.delete(source);rebuild();
  },()=>{errors.add(source);more.set(source,false);schedule();});
  stops.push(stop);
 }
 load.onclick=async()=>{
  load.disabled=true;
  await Promise.all(SOURCES.map(async([source,field])=>{
   if(!more.get(source)||!cursors.get(source))return;
   try{const snap=await getDocs(query(collection(db,source),orderBy(field,"desc"),startAfter(cursors.get(source)),limit(PAGE)));
    const m=older.get(source)||new Map();for(const s of snap.docs){const row=normalize(source,s.id,s.data());if(row)m.set(row.key,row);}
    older.set(source,m);cursors.set(source,snap.docs.at(-1)||cursors.get(source));more.set(source,snap.size===PAGE);
   }catch{errors.add(source);}
  }));load.disabled=false;rebuild();
 };
 search.oninput=side.onchange=category.onchange=render;
 return ()=>{alive=false;clearTimeout(renderTimer);stops.forEach(f=>f());root.replaceChildren();};
}
