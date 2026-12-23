import {doc,collection,setDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {ACTIVITY_ACTIONS,validActivityTarget} from "./owner-activity-types.js";
const recent=new Map(),active=new Map(),PREFIX="jgh-activity-pending:";
function dataFor(user,side,action,targetId){
 if(!user?.emailVerified||!ACTIVITY_ACTIONS[side]?.includes(action)||!validActivityTarget(action,targetId))return null;
 return {actorUid:user.uid,side,action,targetId,createdAt:serverTimestamp()};
}
// Business changes and their activity signal can be committed together.
export function appendOwnerActivity(batch,db,user,side,action,targetId=""){
 const data=dataFor(user,side,action,targetId);if(!data)return false;
 batch.set(doc(collection(db,"ownerActivity")),data);return true;
}
function keys(uid){
 const out=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(PREFIX+uid+":"))out.push(k);}}catch{}return out;
}
async function flush(db,user){
 if(!user?.emailVerified||(user.auth&&user.auth.currentUser?.uid!==user.uid)||active.get(user.uid)||navigator.onLine===false)return;
 active.set(user.uid,true);
 try{
  for(const key of keys(user.uid)){
   let item;try{item=JSON.parse(localStorage.getItem(key)||"null");}catch{continue;}
   if(!item)continue;
   const data=dataFor(user,item.side,item.action,item.targetId);
   if(!data||!/^[A-Za-z0-9]{20}$/.test(item.id||"")){try{localStorage.removeItem(key);}catch{}continue;}
   try{await setDoc(doc(db,"ownerActivity",item.id),data);localStorage.removeItem(key);}
   catch(e){
    // A duplicate already committed before the browser closed is also denied by the create-only rule.
    if(e?.code==="permission-denied"){try{localStorage.removeItem(key);}catch{}console.warn("An activity signal could not be accepted.");}
    else break;
   }
  }
 }finally{active.delete(user.uid);}
}
const sessions=new Map();let listeners=false;
function connect(db,user){
 sessions.set(user.uid,{db,user});
 if(listeners)return;listeners=true;
 const retry=()=>{for(const [uid,s] of sessions){if(s.user.auth&&s.user.auth.currentUser?.uid!==uid){sessions.delete(uid);continue;}void flush(s.db,s.user);}};
 window.addEventListener("online",retry);setInterval(retry,30000);
}
export function recordOwnerActivity(db,user,side,action,targetId=""){
 const data=dataFor(user,side,action,targetId);if(!data)return;
 const key=[user.uid,side,action,targetId].join(":");
 if(["open_section","view_property","view_lead","check_match","open_conversation"].includes(action)){
  const now=Date.now();if(now-(recent.get(key)||0)<15000){void flush(db,user);return;}
  recent.set(key,now);if(recent.size>1000)recent.delete(recent.keys().next().value);
 }
 const ref=doc(collection(db,"ownerActivity"));connect(db,user);
 try{localStorage.setItem(PREFIX+user.uid+":"+ref.id,JSON.stringify({id:ref.id,side,action,targetId}));void flush(db,user);}
 catch{void setDoc(ref,data).catch(()=>console.warn("An activity signal could not be saved."));}
}
