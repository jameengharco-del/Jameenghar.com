import {mountChatAlerts} from "./chat-alerts.js?v=sound-1";
import {mountMarketChat} from "./market-chat.js?v=sound-1";
import {createWorkspace} from "./workspace-shell.js?v=return-1";
export function mountBuyerWorkspace({user,db,demandIds,demand,showBrowse,showPlanet,showSaved,signOut,resetPassword}){
 const $=id=>document.getElementById(id);
 const key="jgh-buyer-saved-"+user.uid;
 let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem(key)||"[]").filter(x=>typeof x==="string"));}catch{}
 const panels=document.createElement("div");panels.className="workspace-body buyer-extra";
 const ws=createWorkspace({label:"Buyer Dashboard",items:[
  {id:"browse",label:"All Properties",icon:"home"},{id:"planet",label:"My Planet",icon:"target"},
  {id:"saved",label:"Saved Properties",icon:"bookmark"},{id:"requirement",label:"My Requirement",icon:"file"},
  {id:"chat",label:"Conversations",icon:"leads"},{id:"account",label:"Account Settings",icon:"user"},{id:"post",label:"Post Property",icon:"link",href:"/seller-dashboard.html"},
  {id:"website",label:"JameenGhar Website",icon:"link",href:"/?website=1"}
 ],onSelect:select});
 const main=document.querySelector("main"),parent=main.parentNode,anchor=document.createComment("buyer workspace");parent.insertBefore(anchor,main);parent.insertBefore(ws.shell,main);
 const body=document.createElement("div");body.className="buyer-workspace-main";ws.content.append(body);body.append(main,panels);
 const welcome=document.createElement("section");welcome.className="buyer-welcome";
 const heading=document.createElement("h1");heading.textContent="Your property workspace";
 const subtitle=document.createElement("p");subtitle.textContent="Explore verified listings and find properties that match your requirement.";
 const facts=document.createElement("div");facts.className="buyer-facts";
 for(const text of [demand.purpose,demand.propertyType,"Near "+demand.locationLabel,"₹"+Number(demand.budget).toLocaleString("en-IN")]){const chip=document.createElement("span");chip.textContent=text;facts.append(chip);}
 const action=document.createElement("button");action.className="workspace-action";action.textContent="Open My Planet";action.onclick=()=>{ws.select("planet");select("planet");};
 welcome.append(heading,subtitle,facts,action);main.before(welcome);
 ws.actions.append(document.createTextNode("Verified buyer"));
 document.body.classList.add("buyer-workspace-on");
 function el(tag,t){const n=document.createElement(tag);n.textContent=t;return n;}
 function card(title,desc){const c=el("section","");c.className="workspace-card";c.append(el("h2",title),el("p",desc));return c;}
 let stopChat=null,chatId=new URLSearchParams(location.search).get("conversation");
 const stopAlerts=mountChatAlerts({db,user,side:"buyer",demandIds,container:ws.actions,onOpen:id=>{chatId=id;ws.select("chat");select("chat");}});
 function select(view){
  stopChat?.();stopChat=null;
  const extra=["requirement","account","chat"].includes(view);main.hidden=extra;welcome.hidden=extra;panels.hidden=!extra;panels.replaceChildren();
  if(view==="browse")showBrowse();
  if(view==="planet")showPlanet();
  if(view==="saved")showSaved(saved);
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
  if(!extra)main.scrollIntoView({block:"start"});
 }
 function toggle(id){if(saved.has(id))saved.delete(id);else saved.add(id);
  try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}
  document.dispatchEvent(new CustomEvent("buyer-saved-update",{detail:[...saved]}));
 }
 const handler=e=>toggle(e.detail);document.addEventListener("buyer-save-property",handler);
 document.dispatchEvent(new CustomEvent("buyer-saved-update",{detail:[...saved]}));
 panels.hidden=true;
 return {select(view){ws.select(view);select(view);},destroy(){stopAlerts();stopChat?.();document.removeEventListener("buyer-save-property",handler);welcome.remove();anchor.replaceWith(main);ws.shell.remove();document.body.classList.remove("buyer-workspace-on");}};
}

