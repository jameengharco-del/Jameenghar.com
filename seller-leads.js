import {collection,query,orderBy,limit,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {createDemandMap} from "./demand-map.js";
export function initSellerWorkspace(db) {
 const el=id=>document.getElementById(id);
 let stop=null, maps=[], active=true;
 function clearMaps(){maps.forEach(m=>m.destroy());maps=[];}
 function show(work){
  el("sellerLeadPanel").hidden=work;el("sellerWorkPanel").hidden=!work;
  el("sellerShowLeads").setAttribute("aria-pressed",String(!work));
  el("sellerShowWorkspace").setAttribute("aria-pressed",String(work));
  if(work){if(stop)stop();stop=null;clearMaps();return;}
  if(stop)return;
  const status=el("sellerLeadStatus"),list=el("sellerLeadList");
  status.textContent="Loading verified demands…";
  stop=onSnapshot(query(collection(db,"sellerDemandCards"),orderBy("createdAt","desc"),limit(100)),snap=>{
   if(!active)return;
   clearMaps();list.replaceChildren();
   for(const row of snap.docs){
    const d=row.data();if(d.status!=="open")continue;
    const card=document.createElement("article");
    const title=document.createElement("h3");title.textContent=d.purpose+" · "+d.propertyType;
    const details=document.createElement("p");details.textContent=d.size+" "+d.sizeUnit+" · ₹"+Number(d.budget).toLocaleString("en-IN")+" · "+d.locationLabel;
    const note=document.createElement("p");note.textContent="Email verified · "+(d.createdAt?.toDate?.().toLocaleString("en-IN")||"Recently");
    const button=document.createElement("button");button.type="button";button.textContent="View approximate map";
    const map=document.createElement("div");map.hidden=true;let instance=null;
    button.onclick=()=>{map.hidden=!map.hidden;button.textContent=map.hidden?"View approximate map":"Hide map";
     if(!map.hidden&&!instance){instance=createDemandMap(map,{cell:{latCell:d.latCell,lngCell:d.lngCell},readOnly:true});maps.push(instance);}};
    card.append(title,details,note,button,map);list.append(card);
   }
   status.textContent=list.children.length?"Latest verified requirements":"No open verified requirements yet.";
  },()=>{status.textContent="Could not load leads. Please refresh or try again.";});
 }
 el("sellerShowLeads").onclick=()=>show(false);el("sellerShowWorkspace").onclick=()=>show(true);
 show(false);
 return ()=>{active=false;if(stop)stop();clearMaps();};
}
