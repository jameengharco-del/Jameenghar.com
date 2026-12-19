import fs from "node:fs";
import {initializeTestEnvironment, assertSucceeds, assertFails} from "@firebase/rules-unit-testing";
import {doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, deleteDoc} from "firebase/firestore";
const env = await initializeTestEnvironment({projectId:"demo-jameenghar",firestore:{
  host:"127.0.0.1",port:8080,rules:fs.readFileSync("firestore.rules","utf8")}});
const a = env.authenticatedContext("buyer-a",{email_verified:true}).firestore();
const b = env.authenticatedContext("buyer-b",{email_verified:true}).firestore();
const unverified = env.authenticatedContext("buyer-a",{email_verified:false}).firestore();
const anon = env.unauthenticatedContext().firestore();
const crm = env.authenticatedContext("crm",{email_verified:true}).firestore();
const demand = {creatorUid:"buyer-a",creatorName:"Asha Sharma",source:"visitor",verification:"email",
 status:"open",purpose:"Buy",propertyType:"Flat",size:1200,sizeUnit:"sq ft",budget:5000000,
 locationLabel:"Mansarovar",latCell:2691,lngCell:7579};
const own = db => query(collection(db,"marketDemands"),where("source","==","visitor"),
 where("creatorUid","==","buyer-a"),where("verification","==","email"));
try {
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx => {
   const db=ctx.firestore();
   await setDoc(doc(db,"marketDemands","a"),demand);
   await setDoc(doc(db,"marketDemands","b"),{...demand,creatorUid:"buyer-b"});
   await setDoc(doc(db,"marketDemands","crm"),{...demand,source:"crm"});
   await setDoc(doc(db,"users","crm"),{role:"crm",status:"approved",emailVerificationRequired:true});
 });
 await assertSucceeds(getDoc(doc(a,"marketDemands","a")));
 await assertSucceeds(getDocs(own(a)));
 await assertFails(getDoc(doc(a,"marketDemands","b")));
 await assertFails(getDoc(doc(a,"marketDemands","crm")));
 await assertFails(getDocs(collection(a,"marketDemands")));
 await assertFails(getDocs(own(b)));
 await assertFails(getDocs(own(unverified)));
 await assertFails(getDoc(doc(anon,"marketDemands","a")));
 await assertFails(updateDoc(doc(a,"marketDemands","a"),{budget:100}));
 await assertFails(deleteDoc(doc(a,"marketDemands","a")));
 await assertFails(getDoc(doc(a,"marketplacePrivate","a")));
 await assertSucceeds(getDocs(collection(crm,"marketDemands")));
 console.log("PASS buyer ownership, verification, private records and CRM access");
} finally { await env.cleanup(); }
