import {collection,getDocs,doc,writeBatch} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {sellerDemandCard} from "./seller-demand-card-data.js";
export async function syncSellerDemandCards(db) {
 const snapshot=await getDocs(collection(db,"marketDemands"));
 let count=0,batch=writeBatch(db),pending=0;
 for(const item of snapshot.docs){
  const card=sellerDemandCard(item.data());
  const ref=doc(db,"sellerDemandCards",item.id);
  if(card){batch.set(ref,card);count++;}else{batch.delete(ref);}
  if(++pending===8){await batch.commit();batch=writeBatch(db);pending=0;}
 }
 if(pending)await batch.commit();
 return count;
}
