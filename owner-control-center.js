import {mountPostManager} from "./post-manager.js?v=film45";
import {collection,query,where,orderBy,limit,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {openOwnerRecordBrowser} from "./owner-record-browser.js?v=1";
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function action(label,fn){const b=el("button",label,"oc-action");b.type="button";b.onclick=fn;return b;}
function link(label,href){const a=el("a",label,"oc-action");a.href=href;return a;}
const TOOLS={
 listings:[["Property review","Review pending listings and approve or reject after checking the details.","#owner-review"],["Requirement review","Review pending marketplace requirements.","#owner-review"]],
 publishing:[["Social delivery","Review rendering, voice-over and delivery status.","#owner-publishing"]],
 matching:[["Property matches","Run the matching scan and review suggested matches.","#owner-matches"],["Interest approvals","Review buyer and seller interest responses.","#owner-interests"],["Managed deals","Track deal stages and follow-up dates.","#owner-deals"],["Invitations","Review seller invitations.","#owner-invitations"]],
 stays:[["JameenGhar Stays","Manage stays approvals, bookings and rates.","/daybnb-admin.html"]]
};
function toolCards(root,kind){
 const grid=el("div",undefined,"oc-grid");
 for(const [title,desc,hash] of TOOLS[kind]||[]){
  const card=el("article",undefined,"oc-card");card.append(el("h3",title),el("p",desc),link("Open "+title,hash.startsWith("#")?"/smart-matching.html"+hash:hash));grid.append(card);
 }root.append(grid);
}
export function mountOwnerControlCenter(root,db,kind,go){
 root.replaceChildren();root.classList.add("owner-control");
 const title={overview:"Owner Command Center",listings:"Listings & Review",publishing:"Social Publishing",matching:"Matching & Deals",stays:"JameenGhar Stays"}[kind];
 root.append(el("div","JAMEENGHAR · OWNER WORKSPACE","oc-kicker"),el("h2",title),el("p",kind==="overview"?"Choose a work area or open a queue that needs attention.":"Open the relevant workspace to review and take action."));
 if(kind!=="overview"){toolCards(root,kind);if(kind==="stays"||kind==="matching")return ()=>{};}
 const stops=[],grid=el("div",undefined,"oc-grid"),status=el("p","","oc-status");status.setAttribute("role","status");root.append(grid,status);
 const sources=kind==="overview"?[
  ["Pending listings","marketplaceProperties",["status","==","pending_verification"],"listings"],
  ["Unpublished drafts","sellerListingDrafts",null,"drafts"],
  ["Buyer requirements","marketDemands",["status","==","open"],"leads"],
  ["Social delivery","socialPublishing",null,"publishing"]
 ]:kind==="listings"?[
  ["Pending listings","marketplaceProperties",["status","==","pending_verification"],"review"],
  ["Pending requirements","marketplaceRequirements",["status","==","pending_review"],"review"]
 ]:kind==="publishing"?[["Delivery records","socialPublishing",null,"publishing"]]:[];
 let failed=0;
 for(const [label,collectionName,condition,dest] of sources){
  const card=el("article",undefined,"oc-card"),number=el("button","…","oc-number report-number"),heading=el("h3",label),note=el("p","Loading records…");
  number.disabled=true;card.append(heading,number,note,["review"].includes(dest)?link("Open review queue","/smart-matching.html#owner-review"):
   dest==="publishing"&&kind==="publishing"?link("Open delivery workspace","/smart-matching.html#owner-publishing"):action("View "+label+" records",()=>number.onclick?.()));
  grid.append(card);
  const base=collection(db,collectionName),q=condition?query(base,where(...condition),limit(50)):query(base,limit(50));
  stops.push(onSnapshot(q,snap=>{number.textContent=snap.size===50?"50+":String(snap.size);note.textContent="Records currently loaded";number.type="button";number.disabled=false;number.setAttribute("aria-label","View "+label+" records · "+(snap.size===50?"50+":snap.size));number.onclick=()=>collectionName==="marketplaceProperties"&&condition?.[2]==="pending_verification"?go("pending"):openOwnerRecordBrowser({title:label+" · loaded records",records:snap.docs,collectionName});},
   ()=>{number.disabled=true;number.textContent="—";note.textContent="Could not load. Reopen this tab to retry.";failed++;status.textContent="Some workspace counts are unavailable.";}));
 }
 if(kind==="publishing")stops.push(mountPostManager(root,db));
 if(kind==="overview"){
  const nav=el("div",undefined,"oc-shortcuts");root.append(el("h3","Workspaces"),nav);
  for(const [id,label] of [["activity","Buyer & Seller Activity"],["leads","Lead Management"],["accounts","Account Approvals"],["listings","Listings & Review"],["drafts","Drafts & Seller Roles"],["matching","Matching & Deals"],["publishing","Social Publishing"],["reports","Performance Reports"],["notifications","Notifications"],["stays","Stays"]])nav.append(action(label,()=>go(id)));
 }
 return ()=>stops.forEach(f=>f());
}
