import {addMedia} from "./media-edits.js";
import {editSize} from "./size-edits.js";
import {openCountList,countButton} from "./count-navigation.js?v=1";
import {recordOwnerActivity,appendOwnerActivity} from "./owner-activity-log.js?v=2";
import {mountChatAlerts} from "./chat-alerts.js?v=sound-1";
import {openConversation,mountMarketChat} from "./market-chat.js?v=owner-review-2";
import {sellerDemandCard} from "./seller-demand-card-data.js";
import {dimensionText} from "./property-dimensions.js?v=1";
import {mountSellerAlertPreferences} from "./seller-alert-preferences.js?v=2";
import {collection,doc,getDoc,getDocs,query,where,orderBy,limit,startAfter,onSnapshot,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {createDemandMap} from "./demand-map.js?v=seven-1";
import {matchBuyerListing} from "./smart-match-core.js";
import {filterProperties} from "./dashboard-tools.js?v=1";

const paths={
 file:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h6"/>',
 leads:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M16 3.2a4 4 0 0 1 0 7.6"/>',
 planet:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
 home:'<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',
 plus:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8m-4-4h8"/>',
 message:'<path d="M21 11a8 8 0 0 1-8 8H8l-5 3v-7a8 8 0 0 1-1-4 9 9 0 0 1 9-9h2a8 8 0 0 1 8 9Z"/><path d="M7 10h9m-9 4h6"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 chart:'<path d="M4 21V11m5 10V6m6 15V3m5 18V9"/>',
 video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-1 2-3 1-2-1-2 4 2 2v3l-2 2 2 4 3-1 3 1 1 2h4l1-3 3-1 2 1 2-4-2-2v-3l2-2-2-4-3 1-3-1-1-2Z"/>',
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M9 20a3 3 0 0 0 6 0"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[name]||paths.home)+'</svg>';}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function button(label,fn,cls="outline"){const b=node("button",cls,label);b.type="button";b.onclick=fn;return b;}
function safeImage(url){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname==="ik.imagekit.io"?u.href:"";}catch{return "";}}
const groups=[
 ["Market",[["leads","Leads Universe","leads"],["savedLeads","Saved Leads","file"],["matches","Property Matches","target"]]],
 ["My business",[["workspace","My Working Planet","planet"],["properties","My Properties","home"],["drafts","My Drafts","file"],["post","Post Property","plus"]]],
 ["Client activity",[["chat","Conversations","message"],["enquiries","Enquiries","message"],["visits","Site Visits","calendar"],["buyerForm","Share Buying Requirement","target"]]],
 ["Reports & settings",[["analytics","Business Summary","chart"],["videos","Social Videos","video"],["settings","Settings & Alerts","settings"]]]
];
const titles=Object.fromEntries(groups.flatMap(([,rows])=>rows.map(([id,label])=>[id,label])));
function money(v){return "₹"+Number(v||0).toLocaleString("en-IN");}
function dateText(t){return t?.toDate ? t.toDate().toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST" : "Time unavailable";}
function badge(status){const b=node("span","badge",status);if(/pending|scheduled|new/i.test(status))b.classList.add("pending");if(/reject|cancel/i.test(status))b.classList.add("bad");return b;}
function head(root,eyebrow,title,subtitle){const h=node("div","page-head"),l=node("div");l.append(node("div","eyebrow",eyebrow),node("h1","",title),node("p","muted",subtitle));h.append(l);root.append(h);}
function metric(root,rows){const grid=node("div","metric-grid");for(const [label,value,ic,open] of rows){const box=node("div","metric"),i=node("div","metric-icon");i.innerHTML=icon(ic);const text=node("div");text.append(node("small","",label),open?countButton(value,label,open):node("strong","",String(value)));box.append(i,text);grid.append(box);}root.append(grid);}
function empty(root,message){root.append(node("div","empty",message));}
function propertyListing(p){return {kind:p.propertyType,purpose:p.transactionType==="rent"?"Rent":"Buy",price:p.askingPrice,area:p.area+" "+p.areaUnit,locality:p.locality,city:p.city};}
function matchFor(d,p){return p.status==="active"?matchBuyerListing(d,propertyListing(p)):null;}
export function initSellerDashboard(db,user,{mediaApi,signOut,resetPassword,hasSellerProfile=true}={}){
 const $=id=>document.getElementById(id), root=$("sellerView"), shell=$("dashboard"), form=$("sellerForm"), mount=$("sellerPostMount");
 const state={view:location.hash==="#properties"?"properties":"leads",leads:[],properties:[],items:[],social:{},selected:null,filter:"",purpose:"All",type:"All",period:"all",loading:true,errors:{},matchLead:null};
 const savedKey="jgh-seller-saved-leads:"+user.uid;
 let savedLeads=new Set();try{savedLeads=new Set(JSON.parse(localStorage.getItem(savedKey)||"[]").filter(x=>typeof x==="string"));}catch{}
 function toggleSavedLead(id){
  const removing=savedLeads.has(id);recordOwnerActivity(db,user,"seller",removing?"remove_saved_lead":"save_lead",id);
  if(savedLeads.has(id))savedLeads.delete(id);else savedLeads.add(id);
  try{localStorage.setItem(savedKey,JSON.stringify([...savedLeads]));}catch{}
  if(state.view==="savedLeads"||state.view==="leads")render();
 }
 let stopChat=null,chatId=new URLSearchParams(location.search).get("conversation");
 let map=null,alive=true,stopLeads=null,stopItems=null,formOpen=false;
 let alertPrefs=null,seenInitialLeads=false;
 const alertDetails=node("details","panel"),alertSummary=node("summary","","Notification preferences");alertDetails.append(alertSummary);
 mountSellerAlertPreferences(db,user,alertDetails).then(p=>{alertPrefs=p;}).catch(()=>{});
 let recentLeads=[],olderLeads=[],lastLead=null,hasMoreLeads=false,loadingMore=false,leadGeneration=0,syncMessage="";
 const nav=$("sellerNav");
 nav.replaceChildren();
 function menu(open){shell.classList.toggle("menu-open",open);$("sellerMenu").setAttribute("aria-expanded",String(open));}
 $("sellerMenu").onclick=()=>menu(!shell.classList.contains("menu-open"));
 $("sellerOverlay").onclick=()=>menu(false);
 const escape=e=>{if(e.key==="Escape")menu(false);};document.addEventListener("keydown",escape);
 for(const [label,rows] of groups){
  const group=node("div","side-group");group.append(node("div","side-group-label",label));
  for(const [id,name,ic] of rows){const b=button("",()=>{if(id==="matches")state.matchLead=null;go(id);},"side-link");b.dataset.view=id;b.innerHTML=icon(ic);b.append(node("span","",name));group.append(b);}
  nav.append(group);
 }
 const alertButton=button("",()=>go("leads"),"top-alert");alertButton.id="sellerAlerts";alertButton.setAttribute("aria-label","View latest leads");alertButton.innerHTML=icon("bell");
 const actions=node("div","top-actions");const chip=shell.querySelector(".account-chip");chip.before(actions);const postButton=button("Post Property",()=>go("post"),"primary-post");actions.append(postButton,alertButton,chip);
 const stopAlerts=hasSellerProfile?mountChatAlerts({db,user,side:"seller",container:actions,onOpen:id=>{chatId=id;go("chat");}}):()=>{};
 $("sellerAvatar").textContent=(user.displayName||user.email||"S")[0].toUpperCase();
 mount.append(form);form.hidden=true;
 $("backToSeller").hidden=false;$("backToSeller").textContent="Back to My Working Planet";$("backToSeller").onclick=()=>go("workspace");
 function clearMap(){if(map){map.destroy();map=null;}}
 function go(view,options={}){
  if(view==="buyerForm"){recordOwnerActivity(db,user,"seller","open_section","buyerForm");location.assign("/?startBuyer=1");return;}
  if(!titles[view])view="leads";
  stopChat?.();stopChat=null;
  if(view!==state.view&&["leads","savedLeads"].includes(view)){state.filter="";state.purpose="All";state.type="All";state.period="all";}
  Object.assign(state,options);
  if(state.view!==view)recordOwnerActivity(db,user,"seller","open_section",view);
  state.view=view;formOpen=view==="post";menu(false);clearMap();
  postButton.hidden=view==="leads";
  for(const b of nav.querySelectorAll("[data-view]")){if(b.dataset.view===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
  root.hidden=formOpen;mount.hidden=!formOpen;form.hidden=!formOpen;
  if(!formOpen)render();
 }
 function matches(){
  const list=[];
  for(const d of state.leads){if(state.matchLead&&d.id!==state.matchLead)continue;
   for(const p of state.properties){const m=matchFor(d,p);if(m)list.push({d,p,...m});}}
  return list.sort((a,b)=>b.score-a.score);
 }
 function countNew(){const cutoff=Date.now()-86400000;return state.leads.filter(d=>(d.createdAt?.toMillis?.()||0)>=cutoff).length;}
 function updateAlert(){const n=countNew();alertButton.replaceChildren();alertButton.innerHTML=icon("bell");if(n)alertButton.append(node("span","",String(n)));}
 function shortcuts(root,views){const g=node("div","shortcut-grid");for(const id of views){const b=button("",()=>go(id),"shortcut");b.innerHTML=icon(groups.flatMap(x=>x[1]).find(x=>x[0]===id)[2]);b.append(node("span","",titles[id]));g.append(b);}root.append(g);}
 function drawMap(panel,d){
  clearMap();panel.replaceChildren(node("h3","","Approximate location"));
  if(!d){panel.append(node("p","muted","Select a lead to view its approximate area."));return;}
  panel.append(node("p","map-caption",d.locationLabel));
  const canvas=node("div","demand-map");panel.append(canvas,node("p","map-caption","Area only · exact buyer location stays private."));
  if(Number.isInteger(d.latCell)&&Number.isInteger(d.lngCell))map=createDemandMap(canvas,{cell:{latCell:d.latCell,lngCell:d.lngCell},readOnly:true});
 }
 function combineLeads(){
  state.leads=[...new Map([...recentLeads,...olderLeads].map(d=>[d.id,d])).values()];
 }
 async function loadOlderLeads(){
  if(!lastLead||!hasMoreLeads||loadingMore)return;
  const generation=leadGeneration;loadingMore=true;
  if(state.view==="leads")render();
  try{
   const snap=await getDocs(query(collection(db,"sellerDemandCards"),orderBy("createdAt","desc"),startAfter(lastLead),limit(200)));
   if(!alive||generation!==leadGeneration)return;
   olderLeads.push(...snap.docs.map(s=>({id:s.id,...s.data()})));
   lastLead=snap.docs.at(-1)||lastLead;hasMoreLeads=snap.size===200;delete state.errors.more;combineLeads();
  }catch{if(alive&&generation===leadGeneration)state.errors.more=true;}
  finally{loadingMore=false;if(alive&&state.view==="leads")render();}
 }
 function renderLeads(savedOnly=false){
  head(root,"Market overview",savedOnly?"Saved Leads":"Leads Universe",savedOnly?"Requirements you saved for follow-up on this browser.":"Browse verified buyer requirements, filter the market and start a private conversation.");
  if(!hasSellerProfile){
   const intro=node("section","panel onboarding-panel");
   intro.append(node("h3","","Welcome to your Seller Dashboard"),node("p","muted","Your workspace is ready. Submit your first property to activate access to verified buyer requirements."));
   const actions=node("div","card-actions");actions.append(button("Post your first property",()=>go("post"),"primary-post"),button("Explore My Working Planet",()=>go("workspace")));intro.append(actions);root.append(intro);
   return;
  }
  root.append(alertDetails);
  if(!savedOnly){
   const summary=node("div","seller-quick-summary");
   for(const [label,value,view,description] of [
    ["New in 24h",countNew(),"leads","Review recent requirements"],
    ["Saved leads",savedLeads.size,"savedLeads","Return to your shortlist"],
    ["Property matches",matches().length,"matches","Compare with your listings"],
    ["My properties",state.properties.length,"properties","Track listing status"]
   ]){
    const b=button("",()=>{go(view,label==="New in 24h"?{period:"recent",filter:"",purpose:"All",type:"All"}:view==="matches"?{matchLead:null}:{});},"seller-summary-card");
    b.append(node("strong","",String(value)),node("span","",label),node("small","",description));summary.append(b);
   }
   root.append(summary);
  }
  const layout=node("div","lead-layout"),left=node("section","panel"),right=node("aside","panel map-panel");
  const title=node("div","section-line");title.append(node("h3","","Latest requirements"));left.append(title);
  if(user.uid==="P46WrdzpVWVHVC4t6vqIOYcZfxC3"){
   const result=node("p","hint",syncMessage);result.setAttribute("role","status");
   const sync=button("Sync existing verified demands",async()=>{
    sync.disabled=true;result.textContent="Checking existing demands…";
    try{
     const [demands,cards,leads]=await Promise.all([getDocs(collection(db,"marketDemands")),getDocs(collection(db,"sellerDemandCards")),getDocs(collection(db,"leads"))]);
     const present=new Set(cards.docs.map(x=>x.id)), ids=new Set(demands.docs.map(x=>x.id));
     const missing=demands.docs.filter(x=>!present.has(x.id)&&sellerDemandCard(x.data())&&x.data().verification==="email"&&x.data().createdAt&&["purpose","propertyType","size","sizeUnit","budget","locationLabel","source","status"].every(k=>x.data()[k]!=null)&&Number.isInteger(x.data().latCell)&&Number.isInteger(x.data().lngCell));
     for(let i=0;i<missing.length;i+=10){
      const batch=writeBatch(db);
      for(const x of missing.slice(i,i+10))batch.set(doc(db,"sellerDemandCards",x.id),sellerDemandCard(x.data()));
      await batch.commit();
     }
     const legacy=leads.docs.filter(x=>["buyer","landlord"].includes(x.data().enquiryType)&&!["closed-won","closed-lost"].includes(x.data().status)&&!ids.has(x.id)).length;
     syncMessage="Synced "+missing.length+" verified summaries. "+legacy+" active CRM leads lack a structured shared demand and need review.";result.textContent=syncMessage;
    }catch{syncMessage="Sync could not finish. Retry or check Owner access.";result.textContent=syncMessage;}
    finally{sync.disabled=false;}
   });
   left.append(sync,result);
  }
  const filters=node("div","filters"),search=node("input");search.type="search";search.placeholder="Search loaded leads";search.setAttribute("aria-label","Search leads");search.value=state.filter;
  const purpose=node("select");purpose.setAttribute("aria-label","Purpose");for(const v of ["All","Buy","Rent"]){const o=node("option","",v);o.value=v;if(v==="All")o.textContent="All purposes";purpose.append(o);}purpose.value=state.purpose;
  const type=node("select");type.setAttribute("aria-label","Property type");for(const v of ["All","Flat","House","Plot","Villa","Commercial","Other"]){const o=node("option","",v);o.value=v;if(v==="All")o.textContent="All types";type.append(o);}type.value=state.type;
  const period=node("select");period.setAttribute("aria-label","Lead period");
  for(const [v,label] of [["recent","Last 24 hours"],["all","All active leads"]]){const o=node("option","",label);o.value=v;period.append(o);}period.value=state.period;
  filters.append(period,search,purpose,type);if(savedOnly)period.hidden=true;left.append(filters);
  const list=node("div","lead-list"),paging=node("div","card-actions");left.append(list,paging);layout.append(left,right);root.append(layout);
  function select(d){recordOwnerActivity(db,user,"seller","view_lead",d.id);state.selected=d.id;for(const c of list.children)c.classList.toggle("selected",c.dataset.id===d.id);drawMap(right,d);}
  let savedRecords=[],savedLoading=savedOnly;
  function fill(){
   list.replaceChildren();paging.replaceChildren();const q=state.filter.toLowerCase().trim();
   if(!savedOnly&&hasMoreLeads&&state.period==="all"){const more=button(loadingMore?"Loading…":"Load more active leads",loadOlderLeads);more.disabled=loadingMore;paging.append(more);}
   if(state.errors.more)paging.append(node("p","hint","Could not load older leads. Please retry."));
   const rows=(savedOnly?savedRecords:state.leads).filter(d=>d.status==="open"&&(savedOnly||state.period==="all"||(d.createdAt?.toMillis?.()||0)>=Date.now()-86400000)&&(state.purpose==="All"||d.purpose===state.purpose)&&(state.type==="All"||d.propertyType===state.type)&&(!q||(d.locationLabel+" "+d.propertyType+" "+d.purpose).toLowerCase().includes(q)));
   if(savedLoading){empty(list,"Loading saved leads…");return;}
   if(!savedOnly&&state.errors.leads){empty(list,"Could not load leads. Please refresh.");drawMap(right,null);return;}
   if(!rows.length){empty(list,savedOnly?"No saved active leads yet. Save a lead from Leads Universe.":state.loading?"Loading verified requirements…":"No requirements match these filters.");drawMap(right,null);return;}
   const chosen=rows.find(d=>d.id===state.selected)||rows[0];state.selected=chosen.id;
   for(const d of rows){
    const card=node("article","lead-card"+(d.id===chosen.id?" selected":""));card.dataset.id=d.id;
    const ic=node("div","tile-icon");ic.innerHTML=icon("pin");const body=node("div");
    body.append(node("h3","",d.purpose+" · "+d.propertyType),node("p","",d.size+" "+d.sizeUnit+" · "+money(d.budget)),node("p","",d.locationLabel));
    const badges=node("div","card-actions");badges.append(badge("Email verified"),button(savedLeads.has(d.id)?"Remove from saved":"Save lead",()=>toggleSavedLead(d.id)),button("View map",()=>select(d)),button("Check matches",()=>{recordOwnerActivity(db,user,"seller","check_match",d.id);state.matchLead=d.id;go("matches");}),button("Message buyer",async()=>{
     const b=card.querySelector("[data-chat-start]");if(b)b.disabled=true;
     try{chatId=await openConversation(db,user,d);go("chat");}catch{alert("Could not open the conversation. Please retry.");}finally{if(b)b.disabled=false;}
    }));
    badges.lastElementChild.dataset.chatStart="1";
    if(d.plotLength&&d.plotWidth)body.append(node("p","",d.plotLength+" × "+d.plotWidth+" "+d.dimensionUnit));
    body.append(badges,node("p","hint",dateText(d.createdAt)));card.append(ic,body);list.append(card);
   }
   drawMap(right,chosen);
  }
  period.onchange=()=>{state.period=period.value;fill();};search.oninput=()=>{state.filter=search.value;fill();};purpose.onchange=()=>{state.purpose=purpose.value;fill();};type.onchange=()=>{state.type=type.value;fill();};fill();
  if(savedOnly)Promise.all([...savedLeads].map(async id=>{try{const s=await getDoc(doc(db,"sellerDemandCards",id));return s.exists()?{id:s.id,...s.data()}:null;}catch{return null;}})).then(rows=>{
   if(!alive||state.view!=="savedLeads"||!list.isConnected)return;
   savedRecords=rows.filter(Boolean);savedLoading=false;fill();
  });
 }
 function propertyCards(container,properties){
  if(!properties.length){empty(container,"No property submissions yet.");return;}
  const grid=node("div","property-grid");container.append(grid);
  for(const p of properties){
   const card=node("article","property-card");card.dataset.propertyId=p.id;const cover=node("div","cover"),url=safeImage(p.photoUrls?.[0]);
   if(url){const img=node("img");img.src=url;img.alt="Property front view";img.loading="lazy";cover.append(img);}else cover.innerHTML=icon("home");
   const body=node("div","card-body");body.append(badge(p.status==="active"?"Published":p.status==="rejected"?"Rejected":"Pending review"),node("h3","",p.title||"Property"),node("p","",p.propertyType+" · "+p.locality+", "+p.city),node("p","",money(p.askingPrice)+" · "+p.area+" "+p.areaUnit));
   if(p.description){const info=node("p","",p.description);info.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere";body.append(info);}
   if(dimensionText(p))body.append(node("p","",dimensionText(p)));
   const actions=node("div","card-actions");
   const privatePin=button("Open my private pin",async()=>{
    privatePin.disabled=true;
    try{
     const snap=await getDoc(doc(db,"marketplacePrivate",p.proofDocumentId));
     const value=snap.exists()?snap.data().mapPin:"";
     const url=new URL(value);
     if(url.protocol!=="https:"||!((url.hostname==="www.google.com"&&url.pathname.startsWith("/maps"))||url.hostname==="maps.app.goo.gl"||(url.hostname==="goo.gl"&&url.pathname.startsWith("/maps/"))))throw Error();
     const link=node("a","","Open private pin in Google Maps ↗");link.href=url.href;link.target="_blank";link.rel="noopener noreferrer";privatePin.replaceWith(link);
    }catch{privatePin.disabled=false;actions.append(node("span","hint","Private pin unavailable."));}
   });
   actions.append(privatePin,button("Add photos or videos",()=>addMedia(db,p,user,mediaApi)),button("Edit property size",()=>editSize(db,p,user.uid)));body.append(actions);card.append(cover,body);grid.append(card);
  }
 }
 function openTrackerCount(title,items){
  openCountList({title,records:items,label:x=>state.properties.find(p=>p.id===x.propertyId)?.title||"Property activity",
   detail:x=>[x.kind,x.status,x.scheduledFor].filter(Boolean).join(" · "),onOpen:x=>{
    go(x.kind==="visit"?"visits":"enquiries");
    const card=[...root.querySelectorAll("[data-work-item]")].find(e=>e.dataset.workItem===x.id);
    if(card){card.scrollIntoView({block:"center"});card.tabIndex=-1;card.focus({preventScroll:true});}
   }});
 }
 function propertyCount(status="all"){return ()=>go("properties",{propertyStatus:status});}
 function matchCount(){go("matches",{matchLead:null});}
 function renderWorkspace(){
  head(root,"Seller workspace","My Working Planet","Your properties, matches and follow-ups in one place.");
  const openItems=state.items.filter(x=>!["completed","cancelled"].includes(x.status));
  metric(root,[["Properties",state.properties.length,"home",propertyCount()],["Potential matches",matches().length,"target",matchCount],["Open follow-ups",openItems.length,"calendar",()=>openTrackerCount("Open follow-ups",openItems)]]);
  shortcuts(root,["properties","post","enquiries","matches","visits","analytics","videos"]);
  const p=node("section","panel");p.style.marginTop="20px";p.append(node("h3","","Recent properties"));propertyCards(p,state.properties.slice(0,3));root.append(p);
 }
 async function renderDrafts(){
  head(root,"Private workspace","My Drafts","Resume your unfinished property listing. Photos, video and proof must be added again.");
  const panel=node("section","panel");panel.textContent="Loading your private draft…";root.append(panel);
  try{const snap=await getDoc(doc(db,"sellerListingDrafts",user.uid));if(!alive||state.view!=="drafts")return;
   panel.replaceChildren();if(!snap.exists()){panel.append(node("p","muted","No saved drafts yet."),button("Post Property",()=>go("post"),"primary-post"));return;}
   const d=snap.data();panel.append(node("h3","",d.title||"Unfinished property"),node("p","muted",(d.locality||"Location not entered")+" · "+dateText(d.updatedAt)),button("Resume draft",()=>go("post"),"primary-post"));
   const label=node("label","muted","Listing reminders "),toggle=document.createElement("input"),message=node("p","muted","");
   toggle.type="checkbox";toggle.checked=d.remindersEnabled===true;label.append(toggle);panel.append(label,message);
   toggle.addEventListener("change",async()=>{const enabled=toggle.checked;toggle.disabled=true;
    try{await updateDoc(doc(db,"sellerListingDrafts",user.uid),{remindersEnabled:enabled,updatedAt:serverTimestamp()});message.textContent=enabled?"Reminders enabled.":"Reminders disabled.";}
    catch{toggle.checked=!enabled;message.textContent="Could not update reminders. Please retry.";}finally{toggle.disabled=false;}
   });
  }catch{if(alive&&state.view==="drafts")panel.textContent="Could not load your private draft. Please retry.";}
 }
 function renderProperties(){head(root,"Property workspace","My Properties","Review your listings, check their status and open your private location.");
  const bar=node("div","card-actions");bar.append(button("Post Property",()=>go("post"),""),button("Refresh properties",()=>loadProperties()));root.append(bar);
  const filters=node("div","property-filters"),search=node("input"),status=node("select"),list=node("div");
  search.type="search";search.placeholder="Search title or locality";search.setAttribute("aria-label","Search my properties");status.setAttribute("aria-label","Listing status");
  for(const [v,label] of [["all","All statuses"],["active","Published"],["pending","Pending review"],["rejected","Rejected"]]){
   const o=node("option","",label);o.value=v;status.append(o);
  }
  function fill(){list.replaceChildren();
   const rows=filterProperties(state.properties,search.value,status.value);
   if(state.errors.properties)empty(list,"Properties could not be loaded. Try refreshing.");
   else propertyCards(list,rows);
  }
  status.value=state.propertyStatus||"all";filters.append(search,status);root.append(filters,list);search.oninput=fill;status.onchange=()=>{state.propertyStatus=status.value;fill();};fill();
 }
 function renderMatches(){
  head(root,"Matching","Smart Matches","Indicative matches based on type, budget and approximate locality.");
  if(state.matchLead){const line=node("div","notice","Showing matches for one selected requirement. ");line.append(button("Show all",()=>{state.matchLead=null;render();}));root.append(line);}
  const rows=matches();if(!rows.length){empty(root,"No matching published properties found. Add a property or check again when new leads arrive.");return;}
  const list=node("div","task-list");root.append(list);
  for(const m of rows){const card=node("article","task-card");card.append(badge(m.score+"% indicative match"),node("h3","",m.p.title),node("p","",m.d.purpose+" · "+m.d.propertyType+" · "+m.d.locationLabel+" · "+money(m.d.budget)),node("p","hint","Approximate locality match. Confirm details before contacting anyone."));list.append(card);}
 }
 function renderTracker(kind){
  const visit=kind==="visit";head(root,visit?"Follow-ups":"Activity",visit?"Site Visits":"Enquiries",visit?"Track your scheduled property visits privately.":"Record enquiries you receive. Entries are private to your account; automatic inbox delivery is not connected.");
  if(state.errors.items){empty(root,"Workspace records could not be loaded.");return;}
  if(!state.properties.length){empty(root,"Post a property before adding an entry.");return;}
  const panel=node("section","panel"),f=node("form","inline-form");panel.append(node("h3","",visit?"Schedule a visit":"Add an enquiry"),f);root.append(panel);
  const label=node("label","", "Property"),select=node("select");select.required=true;
  for(const p of state.properties){const o=node("option","",p.title||p.id);o.value=p.id;select.append(o);}label.append(select);f.append(label);
  let date=null;if(visit){const l=node("label","","Visit date and time");date=node("input");date.type="datetime-local";date.required=true;l.append(date);f.append(l);}
  const nl=node("label","","Private note (optional)"),note=node("textarea");note.maxLength=500;note.rows=2;note.placeholder="Avoid adding phone numbers or identity documents";nl.append(note);f.append(nl);
  const save=node("button","","Save "+(visit?"visit":"enquiry"));save.type="submit";f.append(save);
  f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{
   const ref=doc(collection(db,"sellerWorkspaces",user.uid,"items"));
   const batch=writeBatch(db);batch.set(ref,{kind,propertyId:select.value,note:note.value.trim(),scheduledFor:date?date.value:"",status:visit?"scheduled":"new",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   appendOwnerActivity(batch,db,user,"seller",visit?"create_visit":"create_enquiry",ref.id);await batch.commit();
   note.value="";if(date)date.value="";formOpen=false;render();
  }catch{alert("Could not save. Please try again.");}finally{save.disabled=false;}};
  f.oninput=()=>{formOpen=true;};
  const list=node("div","task-list");list.style.marginTop="16px";root.append(list);
  const items=state.items.filter(x=>x.kind===kind);
  if(!items.length){empty(list,visit?"No visits scheduled.":"No enquiries recorded yet.");return;}
  for(const x of items){
   const card=node("article","task-card");card.dataset.workItem=x.id;card.append(badge(x.status),node("h3","",state.properties.find(p=>p.id===x.propertyId)?.title||"Property"),node("p","",visit?x.scheduledFor:dateText(x.createdAt)));
   if(x.note)card.append(node("p","",x.note));const a=node("div","card-actions");
   if(!["completed","cancelled"].includes(x.status))a.append(button("Mark complete",async()=>{try{const batch=writeBatch(db);batch.update(doc(db,"sellerWorkspaces",user.uid,"items",x.id),{status:"completed",updatedAt:serverTimestamp()});appendOwnerActivity(batch,db,user,"seller",visit?"complete_visit":"complete_enquiry",x.id);await batch.commit();}catch{alert("Update failed.");}}));
   const editor=node("form","inline-form followup-editor");editor.hidden=true;
   const label=node("label","","Private note"),edit=node("textarea");edit.maxLength=500;edit.value=x.note||"";label.append(edit);editor.append(label);
   let when=null;if(visit){const l=node("label","","Visit date and time");when=node("input");when.type="datetime-local";when.required=true;when.value=x.scheduledFor||"";l.append(when);editor.append(l);}
   const saveEdit=node("button","","Save changes"),cancelEdit=button("Cancel",()=>{editor.hidden=true;});saveEdit.type="submit";editor.append(saveEdit,cancelEdit);
   editor.onsubmit=async e=>{e.preventDefault();saveEdit.disabled=true;try{
    const batch=writeBatch(db);batch.update(doc(db,"sellerWorkspaces",user.uid,"items",x.id),{note:edit.value.trim(),scheduledFor:when?when.value:"",updatedAt:serverTimestamp()});appendOwnerActivity(batch,db,user,"seller",visit?"update_visit":"update_enquiry",x.id);await batch.commit();editor.hidden=true;
   }catch{alert("Could not update this entry.");}finally{saveEdit.disabled=false;}};
   a.append(button("Edit details",()=>{editor.hidden=!editor.hidden;if(!editor.hidden)edit.focus();}));
   a.append(button("Remove",async()=>{if(!confirm("Remove this private entry?"))return;try{const batch=writeBatch(db);batch.delete(doc(db,"sellerWorkspaces",user.uid,"items",x.id));appendOwnerActivity(batch,db,user,"seller",visit?"remove_visit":"remove_enquiry",x.id);await batch.commit();}catch{alert("Removal failed.");}},"danger"));card.append(a,editor);list.append(card);
  }
 }
 function renderAnalytics(){
  head(root,"Insights","Analytics","A summary of records currently available in your workspace.");
  metric(root,[["Published",state.properties.filter(p=>p.status==="active").length,"home",propertyCount("active")],["Potential matches",matches().length,"target",matchCount],["Tracked activity",state.items.length,"chart",()=>openTrackerCount("Tracked activity",state.items)]]);
  const p=node("section","panel");p.append(node("h3","","Property status breakdown"));
  for(const [name,status,fn] of [["Published","active",x=>x.status==="active"],["Pending","pending",x=>x.status!=="active"&&x.status!=="rejected"],["Rejected","rejected",x=>x.status==="rejected"]]){const line=node("p","",name+" · ");line.append(countButton(state.properties.filter(fn).length,name,propertyCount(status)));p.append(line);}
  p.append(node("p","hint","Website views and conversion analytics are not connected in this workspace."));root.append(p);
 }
 function renderVideos(){
  head(root,"Media workspace","Social Videos","Video preparation and delivery status for your properties.");
  if(!state.properties.length){empty(root,"No property videos submitted yet.");return;}
  const list=node("div","task-list");root.append(list);
  for(const p of state.properties){const j=state.social[p.id],card=node("article","task-card");card.append(node("h3","",p.title),badge(j?.status||"No social job"),node("p","",j?("Rendering: "+(j.productionStatus||"Not started")+" · Audio: "+(j.audioStatus||"Not started")):"Social publishing has not been connected for this property."));
   if(p.videoUrl&&safeImage(p.videoUrl)){const a=node("a","action outline","View source video");a.href=safeImage(p.videoUrl);a.target="_blank";a.rel="noopener";card.append(a);}
   if(j?.channels)for(const [name,v] of Object.entries(j.channels))card.append(node("p","hint",name+" · "+(v.status||"Not started")));
   list.append(card);}
 }
 function renderSettings(){
  head(root,"Account","Settings","Manage your JameenGhar seller session.");
  const p=node("section","panel");p.append(node("h3","","Verified account"),node("p","",user.email||"Email verified"),badge("Email verified"));
  const a=node("div","card-actions");a.append(button("Send password reset email",async()=>{try{await resetPassword();alert("If the account exists, a reset email has been sent.");}catch{alert("Could not request a reset. Try again.");}}),
   button("Sign out",async()=>{try{await signOut();}catch{alert("Sign out failed.");}},"danger"));p.append(a);root.append(p);
 }
 function render(){
  if(!alive||state.view==="post")return;
  clearMap();root.replaceChildren();
  if(state.view==="chat"){stopChat?.();stopChat=mountMarketChat(root,db,user,"seller",{initialId:chatId});chatId=null;}
  else if(state.view==="leads"||state.view==="savedLeads")renderLeads(state.view==="savedLeads");else if(state.view==="workspace")renderWorkspace();else if(state.view==="properties")renderProperties();else if(state.view==="drafts")renderDrafts();
  else if(state.view==="matches")renderMatches();else if(state.view==="enquiries"||state.view==="visits")renderTracker(state.view==="visits"?"visit":"enquiry");
  else if(state.view==="analytics")renderAnalytics();else if(state.view==="videos")renderVideos();else if(state.view==="settings")renderSettings();
 }
 async function loadProperties(){
  try{
   const apps=await getDocs(query(collection(db,"sellerApplications"),where("sellerUid","==",user.uid)));
   const props=await Promise.all(apps.docs.map(async a=>{const s=await getDoc(doc(db,"marketplaceProperties",a.id));return s.exists()?{id:a.id,...s.data()}:null;}));
   if(!alive)return;state.properties=props.filter(Boolean).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
   const jobs=await Promise.all(state.properties.map(async p=>{try{const s=await getDoc(doc(db,"socialPublishing",p.id));return [p.id,s.exists()?s.data():null];}catch{return [p.id,null];}}));
   if(!alive)return;state.social=Object.fromEntries(jobs);
   if(!formOpen)render();
  }catch{state.errors.properties=true;if(!formOpen)render();}
 }
 if(hasSellerProfile)stopLeads=onSnapshot(query(collection(db,"sellerDemandCards"),orderBy("createdAt","desc"),limit(200)),snap=>{
  if(!alive)return;
  
  seenInitialLeads=true;
  leadGeneration++;recentLeads=snap.docs.map(s=>({id:s.id,...s.data()}));olderLeads=[];
  lastLead=snap.docs.at(-1)||null;hasMoreLeads=snap.size===200;combineLeads();
  state.loading=false;delete state.errors.leads;delete state.errors.more;updateAlert();
  if(["leads","matches","workspace","analytics"].includes(state.view))render();
 },()=>{state.loading=false;state.errors.leads=true;if(state.view==="leads")render();});
 if(hasSellerProfile)stopItems=onSnapshot(query(collection(db,"sellerWorkspaces",user.uid,"items"),orderBy("createdAt","desc")),snap=>{
  if(!alive)return;state.items=snap.docs.map(s=>({id:s.id,...s.data()}));delete state.errors.items;
  if(["workspace","analytics"].includes(state.view)||(["enquiries","visits"].includes(state.view)&&!formOpen))render();
 },()=>{state.errors.items=true;if(!formOpen&&["enquiries","visits"].includes(state.view))render();});
 const requestedView=new URLSearchParams(location.search).get("view");
 recordOwnerActivity(db,user,"seller","open_section",["chat","post","properties"].includes(requestedView)?requestedView:"leads");
 go(["chat","post","properties"].includes(requestedView)?requestedView:"leads");if(hasSellerProfile)loadProperties();else state.loading=false;
 return ()=>{alive=false;stopAlerts();stopChat?.();clearMap();stopLeads?.();stopItems?.();document.removeEventListener("keydown",escape);actions.before(chip);actions.remove();};
}






