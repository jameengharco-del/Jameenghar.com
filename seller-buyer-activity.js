import {collection,doc,getDoc,query,orderBy,limit,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
function el(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
export function mountSellerBuyerActivity(root,db,onCount=()=>{}){
 const heading=el("h2","Seller buying activity"),note=el("p","Verified Seller Dashboard accounts that also submit a buyer requirement appear here for the Owner.");
 const list=el("div","");root.replaceChildren(heading,note,list);let alive=true;
 const stop=onSnapshot(query(collection(db,"sellerBuyerEvents"),orderBy("createdAt","desc"),limit(100)),async snap=>{
  if(!alive)return;onCount(snap.size);list.replaceChildren();
  if(!snap.size){list.append(el("p","No seller buyer activity yet."));return;}
  for(const item of snap.docs){
   const event=item.data(),row=el("section","Loading verified requirement…");row.className="workspace-card";list.append(row);
   try{const demand=await getDoc(doc(db,"marketDemands",event.demandId));if(!alive)return;
    const d=demand.data();row.replaceChildren(el("h3",d?.creatorName||"Verified seller"),el("p",d?d.purpose+" · "+d.propertyType+" · "+d.locationLabel:"Requirement unavailable"),el("small",event.createdAt?.toDate?.().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})||""));
   }catch{row.textContent="Requirement details could not load.";}
  }
 },()=>{list.replaceChildren(el("p","Activity could not load. Please retry."));});
 return ()=>{alive=false;stop();};
}
