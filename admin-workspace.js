import {mountOwnerActivity} from "./owner-activity-panel.js?v=1";
import {mountSellerBuyerActivity} from "./seller-buyer-activity.js?v=1";
import {createWorkspace} from "./workspace-shell.js?v=1";
let mounted=false,stopOperations=null,stopActivity=null,stopTimeline=null;
import {mountSellerOwnerOperations} from "./seller-owner-operations.js?v=3";
export function stopAdminOperations(){stopOperations?.();stopOperations=null;stopActivity?.();stopActivity=null;stopTimeline?.();stopTimeline=null;}
export function mountAdminWorkspace(db){
 document.body.classList.add("admin-workspace-on");if(mounted)return;mounted=true;
 const root=document.getElementById("ownerCard"),nodes=[...root.children];
 const index=el=>nodes.indexOf(el);
 const accounts=nodes.findIndex(n=>n.tagName==="H3"&&n.textContent.includes("Dashboard & Owner Account"));
 const follow=nodes.findIndex(n=>n.tagName==="HR"),reports=index(document.getElementById("performanceReports"));
 const toolbar=index(document.getElementById("leadSearch").parentElement);
 const logout=document.getElementById("ownerLogout");
 if([accounts,follow,reports,toolbar].some(x=>x<0))return;
 const panels={};
 const ws=createWorkspace({label:"Admin Dashboard",items:[
  {id:"overview",label:"Overview",icon:"overview"},{id:"activity",label:"Buyer & Seller Activity",icon:"leads"},{id:"leads",label:"Lead Management",icon:"leads"},
  {id:"accounts",label:"Account Approvals",icon:"user"},{id:"reports",label:"Performance Reports",icon:"chart"},
  {id:"matching",label:"Smart Matching",icon:"target",href:"/smart-matching.html"},
  {id:"drafts",label:"Unpublished Listings & Seller Roles",icon:"file"},{id:"sellerBuyer",label:"Seller Buyer Activity",icon:"leads"},
  {id:"stays",label:"Stays Management",icon:"home",href:"/daybnb-admin.html"},
  {id:"website",label:"JameenGhar Website",icon:"link",href:"/"}
 ],onSelect(id){for(const [k,p] of Object.entries(panels))p.hidden=k!==id;
  if(id!=="activity"&&stopTimeline){stopTimeline();stopTimeline=null;}
  if(id==="activity"&&!stopTimeline)stopTimeline=mountOwnerActivity(panels.activity,db);
  if(id==="drafts"&&!stopOperations)stopOperations=mountSellerOwnerOperations(db,panels.drafts);
 }});
 for(const id of ["overview","activity","accounts","leads","reports","drafts","sellerBuyer"]){const p=document.createElement("section");p.className="workspace-view admin-view";p.hidden=id!=="overview";panels[id]=p;ws.content.append(p);}
 const append=(id,arr)=>arr.filter(n=>n!==logout).forEach(n=>panels[id].append(n));
 append("overview",nodes.slice(0,accounts));append("accounts",nodes.slice(accounts,follow));
 append("overview",nodes.slice(follow,reports));append("reports",nodes.slice(reports,toolbar));append("leads",nodes.slice(toolbar));
 stopActivity=mountSellerBuyerActivity(panels.sellerBuyer,db,count=>{
  const btn=[...ws.side.querySelectorAll("button")].find(b=>b.textContent.startsWith("Seller Buyer Activity"));
  if(btn){btn.title=count+" seller buyer submissions";let badge=btn.querySelector(".activity-count");
   if(!badge){badge=document.createElement("span");badge.className="activity-count";btn.append(badge);}
   badge.textContent=String(count);badge.hidden=!count;
  }
  ws.actions.dataset.sellerBuyerCount=String(count);
 });
 ws.actions.append(logout);root.append(ws.shell);
}


