import {recordOwnerActivity} from "./owner-activity-log.js?v=2";
import {mountChatAlerts} from "./chat-alerts.js?v=sound-1";
import {mountMarketChat} from "./market-chat.js?v=owner-review-2";
import {createWorkspace} from "./workspace-shell.js?v=construction-1";
import {toggleCompare,recordRecent} from "./dashboard-tools.js?v=1";
export function mountBuyerWorkspace({user,db,demandIds,demand,getListings,getOverview,showBrowse,showPlanet,showSaved,signOut,resetPassword}){
 const $=id=>document.getElementById(id);
 const key="jgh-buyer-saved-"+user.uid;
 let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem(key)||"[]").filter(x=>typeof x==="string"));}catch{}
 const historyKey="jgh-buyer-history-"+user.uid,compareKey="jgh-buyer-compare-"+user.uid;
 function stored(k){try{return JSON.parse(localStorage.getItem(k)||"[]").filter(x=>typeof x==="string");}catch{return [];}}
 function persist(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}
 let recent=stored(historyKey).slice(0,20),compare=stored(compareKey).slice(0,3),currentView="overview";
 const panels=document.createElement("div");panels.className="workspace-body buyer-extra";
 const ws=createWorkspace({label:"Buyer Dashboard",items:[
  {id:"overview",label:"Dashboard Overview",icon:"overview",group:"Start here"},
  {id:"browse",label:"All Properties",icon:"home",group:"Property search"},{id:"planet",label:"My Planet · Matches",icon:"target"},
  {id:"saved",label:"Saved Properties",icon:"bookmark"},{id:"compare",label:"Compare Properties",icon:"chart"},
  {id:"recent",label:"Recently Viewed",icon:"file"},{id:"requirement",label:"My Requirement",icon:"file"},
  {id:"chat",label:"Conversations",icon:"leads",group:"Activity"},{id:"account",label:"Account Settings",icon:"user",group:"Account"},
  {id:"post",label:"Post Property",icon:"link",href:"/seller-dashboard.html?view=post"},
  {id:"website",label:"JameenGhar Website",icon:"link",href:"/?website=1"}
 ],onSelect:select});
 const main=document.querySelector("main"),parent=main.parentNode,anchor=document.createComment("buyer workspace");parent.insertBefore(anchor,main);parent.insertBefore(ws.shell,main);
 const body=document.createElement("div");body.className="buyer-workspace-main";ws.content.append(body);body.append(main,panels);
 const welcome=document.createElement("section");welcome.className="buyer-welcome";
 const heading=document.createElement("h1");heading.textContent="Buyer Overview";
 const subtitle=document.createElement("p");subtitle.textContent="Find matches, compare your shortlist and keep track of your property search.";
 const facts=document.createElement("div");facts.className="buyer-facts";
 for(const text of [demand.purpose,demand.propertyType,"Near "+demand.locationLabel,"₹"+Number(demand.budget).toLocaleString("en-IN")]){const chip=document.createElement("span");chip.textContent=text;facts.append(chip);}
 const action=document.createElement("button");action.className="workspace-action";action.textContent="Open My Planet";action.onclick=()=>{ws.select("planet");select("planet");};
 welcome.append(heading,subtitle,facts,action);main.before(welcome);
 const overview=document.createElement("section");overview.className="buyer-overview-grid";welcome.after(overview);
 const notice=document.createElement("p");notice.className="buyer-workspace-notice";notice.setAttribute("role","status");notice.hidden=true;overview.after(notice);
 ws.actions.append(document.createTextNode("Verified buyer"));
 document.body.classList.add("buyer-workspace-on");
 function el(tag,t){const n=document.createElement(tag);n.textContent=t;return n;}
 function card(title,desc){const c=el("section","");c.className="workspace-card";c.append(el("h2",title),el("p",desc));return c;}
 function go(view){ws.select(view);select(view);}
 function renderOverview(){
  if(currentView!=="overview")return;
  const data=getOverview();overview.replaceChildren();
  for(const [label,value,desc,target] of [
   ["Matching properties",data.failed?"Unavailable":data.matches??"Checking…","Based on your budget, type and nearby area","planet"],
   ["Saved properties",saved.size,"Your personal shortlist","saved"],
   ["Compare list",compare.length+" / 3","Compare up to three properties","compare"],
   ["Recently viewed",recent.length,"Return to properties you opened","recent"]
  ]){
   const b=el("button","");b.type="button";b.className="buyer-summary-card";b.append(el("strong",String(value)),el("span",label),el("small",desc));b.setAttribute("aria-label",label+" · "+value+" · Open matching view");b.onclick=()=>go(target);overview.append(b);
  }
 }
 function showListing(id){go("browse");document.dispatchEvent(new CustomEvent("buyer-focus-listing",{detail:id}));}
 function publishCompare(){document.dispatchEvent(new CustomEvent("buyer-compare-update",{detail:[...compare]}));}
 function removeCompare(id){compare=compare.filter(x=>x!==id);recordOwnerActivity(db,user,"buyer","remove_compared_property",id);persist(compareKey,compare);publishCompare();if(currentView==="compare")renderCollection("compare");renderOverview();}
 function renderCollection(type){
  panels.replaceChildren();
  const c=card(type==="compare"?"Compare Properties":type==="saved"?"Saved Properties":"Recently Viewed",type==="compare"?"Compare up to three published properties saved on this browser.":type==="saved"?"Your saved shortlist on this browser.":"Properties whose details or location you opened on this browser.");
  const ids=type==="compare"?compare:type==="saved"?[...saved]:recent, listings=new Map(getListings().map(p=>[p.id,p]));
  if(!ids.length)c.append(el("p",type==="compare"?"Choose Compare on a property card to add it here.":type==="saved"?"Save a property to add it here.":"Open a property location or enquiry to see it here."));
  const grid=el("div","");grid.className="buyer-collection-grid";c.append(grid);
  for(const id of ids){
   const p=listings.get(id);if(!p){const unavailable=el("article","Property no longer available");unavailable.className="buyer-collection-card";if(type==="compare"||type==="saved"){const r=el("button","Remove");r.className="workspace-action";r.onclick=()=>type==="compare"?removeCompare(id):toggle(id);unavailable.append(r);}grid.append(unavailable);continue;}
   const item=el("article","");item.className="buyer-collection-card";
   item.append(el("h3",p.title),el("p",p.location),el("p",p.purpose+" · "+p.kind),el("p","₹"+Number(p.price).toLocaleString("en-IN")),el("p",p.area||"Area not specified"));
   const b=el("button","View in listings");b.className="workspace-action";b.onclick=()=>showListing(id);item.append(b);
   if(type==="compare"||type==="saved"){const r=el("button","Remove");r.className="workspace-action";r.onclick=()=>type==="compare"?removeCompare(id):toggle(id);item.append(r);}
   grid.append(item);
  }
  panels.append(c);
 }
 let stopChat=null,chatId=new URLSearchParams(location.search).get("conversation");
 const stopAlerts=mountChatAlerts({db,user,side:"buyer",demandIds,container:ws.actions,onOpen:id=>{chatId=id;ws.select("chat");select("chat");}});
 function select(view){
  currentView=view;notice.hidden=true;recordOwnerActivity(db,user,"buyer","open_section",view);
  stopChat?.();stopChat=null;
  const extra=["requirement","account","chat","compare","recent","saved"].includes(view);main.hidden=extra;welcome.hidden=view!=="overview";overview.hidden=view!=="overview";panels.hidden=!extra;panels.replaceChildren();
  if(view==="overview"){showBrowse();renderOverview();}
  if(view==="browse")showBrowse();
  if(view==="planet")showPlanet();
  if(view==="compare"||view==="recent"||view==="saved")renderCollection(view);
  if(view==="chat"){stopChat=mountMarketChat(panels,db,user,"buyer",{demandIds,initialId:chatId});chatId=null;}
  if(view==="requirement"){
   const c=card("My Requirement","Your verified property search preferences.");
   for(const [label,value] of [["Purpose",demand.purpose],["Property type",demand.propertyType],["Size",demand.size+" "+demand.sizeUnit],["Budget","₹"+Number(demand.budget).toLocaleString("en-IN")],["Nearby area",demand.locationLabel]])c.append(el("p",label+" · "+value));
   if(demand.plotLength&&demand.plotWidth)c.append(el("p","Plot dimensions · "+demand.plotLength+" × "+demand.plotWidth+" "+demand.dimensionUnit));
   const b=el("button","View matching properties");b.className="workspace-action";b.onclick=()=>{ws.select("planet");select("planet");};c.append(b);panels.append(c);
  }
  if(view==="account"){
   const c=card("Account Settings","Your verified JameenGhar buyer account.");c.append(el("p",user.email||""));
   const reset=el("button","Send JameenGhar password reset");reset.className="workspace-action";const status=el("p","");status.setAttribute("role","status");
   reset.onclick=async()=>{try{await resetPassword();status.textContent="If this account exists, a reset email has been requested.";}catch{status.textContent="Could not request a reset. Please retry.";}};
   const out=el("button","Sign out");out.className="workspace-action";out.onclick=signOut;c.append(reset,out,status);panels.append(c);
  }
  if(!extra&&view!=="overview")main.scrollIntoView({block:"start"});
 }
 function toggle(id){const removing=saved.has(id);if(removing)saved.delete(id);else saved.add(id);recordOwnerActivity(db,user,"buyer",removing?"remove_saved_property":"save_property",id);
  try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}
  document.dispatchEvent(new CustomEvent("buyer-saved-update",{detail:[...saved]}));renderOverview();if(currentView==="saved")renderCollection("saved");
 }
 const handler=e=>toggle(e.detail);document.addEventListener("buyer-save-property",handler);
 const onViewed=e=>{recordOwnerActivity(db,user,"buyer","view_property",e.detail);recent=recordRecent(recent,e.detail);persist(historyKey,recent);renderOverview();};
 const onCompare=e=>{const id=e.detail;if(typeof id!=="string")return;
  const result=toggleCompare(compare,id);
  if(result.full){notice.textContent="Compare up to three properties. Remove one from Compare Properties to add another.";notice.hidden=false;return;}
  compare=result.ids;recordOwnerActivity(db,user,"buyer",compare.includes(id)?"compare_property":"remove_compared_property",id);persist(compareKey,compare);publishCompare();renderOverview();
 };
 const update=()=>{renderOverview();if(currentView==="recent"||currentView==="compare"||currentView==="saved")renderCollection(currentView);};
 document.addEventListener("buyer-property-viewed",onViewed);document.addEventListener("buyer-compare-property",onCompare);document.addEventListener("buyer-overview-update",update);
 document.dispatchEvent(new CustomEvent("buyer-saved-update",{detail:[...saved]}));
 publishCompare();
 panels.hidden=true;
 return {select(view){go(view);},destroy(){stopAlerts();stopChat?.();document.removeEventListener("buyer-save-property",handler);document.removeEventListener("buyer-property-viewed",onViewed);document.removeEventListener("buyer-compare-property",onCompare);document.removeEventListener("buyer-overview-update",update);welcome.remove();overview.remove();notice.remove();anchor.replaceWith(main);ws.shell.remove();document.body.classList.remove("buyer-workspace-on");}};
}



