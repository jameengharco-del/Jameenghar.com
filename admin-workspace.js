import {mountCorrection} from "./owner-dimensions.js";
import {watchMedia} from "./media-edits.js";
let stopMedia;
import {watchEdits} from "./size-edits.js";
let stopEdits;
import {mountPending} from "./owner-pending.js?v=2";
let stopPending;
import {mountOwnerActivity,watchOwnerActivity} from "./owner-activity-panel.js?v=3";
import {mountSellerBuyerActivity} from "./seller-buyer-activity.js?v=2";
import {createWorkspace} from "./workspace-shell.js?v=construction-1";
import {mountSellerOwnerOperations} from "./seller-owner-operations.js?v=4";
import {mountOwnerControlCenter} from "./owner-control-center.js?v=film45";
import {mountNotificationDiagnostics} from "./notification-diagnostics.js?v=1";
import {mountLaunchReadiness} from "./owner-launch-readiness.js?v=2";
let stopOffice,officeVersion=0;
let stopLaunch=null,mounted=false,stopOperations=null,stopActivity=null,stopTimeline=null,stopControl=null,ownerWatch=null,resumeAdmin=null;
export function stopAdminOperations(){
 stopMedia?.();stopEdits?.();stopPending?.();stopPending=null;
 officeVersion++;stopOffice?.();stopOffice=null;
 stopOperations?.();stopOperations=null;stopActivity?.();stopActivity=null;stopTimeline?.();stopTimeline=null;
 stopControl?.();stopControl=null;stopLaunch?.();stopLaunch=null;ownerWatch?.stop();ownerWatch=null;
}
export function mountAdminWorkspace(db,auth,officeRows,officeProperties){
 document.body.classList.add("admin-workspace-on");if(mounted){resumeAdmin?.();return;}mounted=true;
 const root=document.getElementById("ownerCard"),nodes=[...root.children];
 const accounts=nodes.findIndex(n=>n.tagName==="H3"&&n.textContent.includes("Dashboard & Owner Account"));
 const follow=nodes.findIndex(n=>n.tagName==="HR"),reports=nodes.indexOf(document.getElementById("performanceReports"));
 const toolbar=nodes.indexOf(document.getElementById("leadSearch").parentElement),logout=document.getElementById("ownerLogout");
 if([accounts,follow,reports,toolbar].some(x=>x<0))return;
 const panels={};let current="overview";
 const ws=createWorkspace({label:"Owner Dashboard",items:[
  {id:"overview",label:"Command Center",icon:"overview",group:"Workspace"},
  {id:"edits",label:"Property edits",icon:"file"},
  {id:"pending",label:"Pending Properties",icon:"file"},
  {id:"office",label:"AI Office",icon:"target"},
  {id:"activity",label:"Buyer & Seller Activity",icon:"leads"},
  {id:"leads",label:"Lead Management",icon:"leads"},
  {id:"accounts",label:"Account Approvals",icon:"user"},
  {id:"listings",label:"Listings & Review",icon:"file",group:"Operations"},
  {id:"drafts",label:"Unpublished Listings & Roles",icon:"file"},
  {id:"matching",label:"Matching & Deals",icon:"target"},
  {id:"publishing",label:"Social Publishing",icon:"link"},
  {id:"sellerBuyer",label:"Seller Buyer Activity",icon:"leads"},
  {id:"reports",label:"Performance Reports",icon:"chart",group:"Management"},
  {id:"notifications",label:"Notifications",icon:"link"},
  {id:"launch",label:"Launch Readiness",icon:"chart"},
  {id:"stays",label:"Stays Management",icon:"home"},
  {id:"website",label:"JameenGhar Website",icon:"link",href:"/"}
 ],onSelect:id=>go(id)});
 function go(id){if(!panels[id])return;ws.select(id);navigate(id);history.replaceState(null,"","#"+id);}
 function navigate(id){
  if(id==="office"&&!stopOffice){
   const version=++officeVersion;
   import('./ai-office.js?v=mix2').then(({mountOffice})=>{
    if(version!==officeVersion||!auth.currentUser)return;
    stopOffice=mountOffice(panels.office,officeRows,officeProperties)
   }).catch(()=>{panels.office.textContent="Reload to open AI Office."})
  }
  current=id;for(const [k,p] of Object.entries(panels))p.hidden=k!==id;
  stopControl?.();stopControl=null;stopLaunch?.();stopLaunch=null;
  if(id==="launch")stopLaunch=mountLaunchReadiness(panels.launch,db,auth);
  if(id!=="activity"&&stopTimeline){stopTimeline();stopTimeline=null;}
  if(id==="activity"){ownerWatch?.seen();if(!stopTimeline)stopTimeline=mountOwnerActivity(panels.activity,db);}
  if(id==="drafts"&&!stopOperations)stopOperations=mountSellerOwnerOperations(db,panels.drafts);
  if(["overview","listings","matching","publishing","stays"].includes(id))stopControl=mountOwnerControlCenter(panels[id],db,id,go);
  if(id==="notifications")mountNotificationDiagnostics(auth,db,panels.notifications);
 }
 for(const id of ["overview","edits","pending","office","activity","accounts","leads","reports","drafts","sellerBuyer","listings","matching","publishing","notifications","stays","launch"]){
  const p=document.createElement("section");p.className="workspace-view admin-view";p.hidden=id!=="overview";panels[id]=p;ws.content.append(p);
 }
 const append=(id,arr)=>arr.filter(n=>n!==logout).forEach(n=>panels[id].append(n));
 const legacy=document.createElement("div");legacy.hidden=true;legacy.append(...nodes.slice(0,accounts));ws.content.append(legacy);
 append("accounts",nodes.slice(accounts,follow));append("leads",nodes.slice(follow,reports));append("reports",nodes.slice(reports,toolbar));append("leads",nodes.slice(toolbar));
 const sync=document.getElementById("syncSellerDemands"),syncStatus=document.getElementById("sellerDemandSyncStatus");
 if(sync){const block=document.createElement("div");block.className="oc-card";const h=document.createElement("h2");h.textContent="Lead synchronization";block.append(h,sync);if(syncStatus)block.append(syncStatus);panels.leads.prepend(block);}
 function startSubscriptions(){
  const media=document.createElement("section"),sizes=document.createElement("section");
  const correct=document.createElement("section");panels.edits.replaceChildren(correct,media,sizes);mountCorrection(correct,db);
  stopMedia=watchMedia(media,db);
  stopEdits=watchEdits(sizes,db);
  stopPending=mountPending(panels.pending,db,ws.side);
  stopActivity=mountSellerBuyerActivity(panels.sellerBuyer,db,count=>{
   const btn=[...ws.side.querySelectorAll("button")].find(b=>b.textContent.startsWith("Seller Buyer Activity"));
   if(btn){let badge=btn.querySelector(".activity-count");if(!badge){badge=document.createElement("span");badge.className="activity-count";btn.append(badge);}badge.textContent=String(count);badge.hidden=!count;}
  });
  ownerWatch=watchOwnerActivity(db,unseen=>{
   const b=[...ws.side.querySelectorAll("button")].find(x=>x.textContent.startsWith("Buyer & Seller Activity"));if(!b)return;
   let badge=b.querySelector(".oa-new");if(!badge){badge=document.createElement("span");badge.className="activity-count oa-new";b.append(badge);}
   badge.textContent="New";badge.hidden=!unseen||current==="activity";
  });
  navigate(current);
 }
 const initial=location.hash.slice(1);if(panels[initial]){current=initial;ws.select(initial);}
 window.addEventListener("hashchange",()=>{const id=location.hash.slice(1);if(panels[id]&&id!==current)go(id);});
 resumeAdmin=()=>{stopAdminOperations();startSubscriptions();};ws.actions.append(logout);root.append(ws.shell);startSubscriptions();
}

