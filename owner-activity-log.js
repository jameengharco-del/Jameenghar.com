import {addDoc,collection,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {ACTIVITY_ACTIONS,validActivityTarget} from "./owner-activity-types.js";
const recent=new Map();
// Activity signals contain only fixed action names and opaque record IDs.
export function recordOwnerActivity(db,user,side,action,targetId=""){
 if(!user?.emailVerified||!ACTIVITY_ACTIONS[side]?.includes(action)||!validActivityTarget(action,targetId))return;
 const key=[user.uid,side,action,targetId].join(":");
 if(["open_section","view_property","view_lead","check_match","open_conversation"].includes(action)){
  const now=Date.now();if(now-(recent.get(key)||0)<15000)return;
  recent.set(key,now);if(recent.size>1000)recent.delete(recent.keys().next().value);
 }
 void addDoc(collection(db,"ownerActivity"),{actorUid:user.uid,side,action,targetId,createdAt:serverTimestamp()}).catch(()=>{});
}
