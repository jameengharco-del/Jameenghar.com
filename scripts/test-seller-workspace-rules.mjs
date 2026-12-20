import fs from "node:fs";
import {initializeTestEnvironment,assertSucceeds,assertFails} from "@firebase/rules-unit-testing";
import {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,serverTimestamp} from "firebase/firestore";
const env=await initializeTestEnvironment({projectId:"demo-jameenghar",firestore:{host:"127.0.0.1",port:8080,rules:fs.readFileSync("firestore.rules","utf8")}});
const uid="seller-a",otherUid="seller-b",propertyId="abcdefghijklmnopqrst";
const a=env.authenticatedContext(uid,{email_verified:true}).firestore();
const b=env.authenticatedContext(otherUid,{email_verified:true}).firestore();
const unverified=env.authenticatedContext(uid,{email_verified:false}).firestore();
const anon=env.unauthenticatedContext().firestore();
const item=db=>doc(db,"sellerWorkspaces",uid,"items","item-a");
const data=()=>({kind:"visit",propertyId,note:"Site visit",scheduledFor:"2026-12-21T10:30",status:"scheduled",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
try{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();
  for(const id of [uid,otherUid])await setDoc(doc(db,"sellerProfiles",id),{firstPropertyId:propertyId,createdAt:serverTimestamp()});
  await setDoc(doc(db,"sellerApplications",propertyId),{sellerUid:uid,propertyId,createdAt:serverTimestamp()});
  await setDoc(doc(db,"socialPublishing",propertyId),{status:"awaiting_renderer"});
 });
 await assertFails(setDoc(item(unverified),data()));
 await assertFails(setDoc(item(b),data()));
 await assertFails(setDoc(item(a),{...data(),propertyId:"zzzzzzzzzzzzzzzzzzzz"}));
 await assertFails(setDoc(item(a),{...data(),buyerPhone:"1234567890"}));
 await assertSucceeds(setDoc(item(a),data()));
 await assertSucceeds(getDocs(collection(a,"sellerWorkspaces",uid,"items")));
 await assertFails(getDoc(item(b)));
 await assertFails(getDoc(item(anon)));
 await assertSucceeds(updateDoc(item(a),{status:"completed",updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(item(a),{propertyId:"zzzzzzzzzzzzzzzzzzzz",updatedAt:serverTimestamp()}));
 await assertSucceeds(getDoc(doc(a,"socialPublishing",propertyId)));
 await assertFails(getDoc(doc(b,"socialPublishing",propertyId)));
 await assertFails(getDocs(collection(a,"socialPublishing")));
 await assertFails(updateDoc(doc(a,"socialPublishing",propertyId),{status:"published"}));
 await assertSucceeds(deleteDoc(item(a)));
 console.log("PASS seller workspace isolation and social status access");
}finally{await env.cleanup();}
