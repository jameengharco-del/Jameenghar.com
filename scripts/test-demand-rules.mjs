import fs from "node:fs";
import {initializeTestEnvironment, assertSucceeds, assertFails} from "@firebase/rules-unit-testing";
import {doc, getDoc, getDocs, collection, setDoc, deleteDoc, writeBatch, serverTimestamp} from "firebase/firestore";
const env = await initializeTestEnvironment({projectId:"demo-jameenghar", firestore:{
  host:"127.0.0.1", port:8080, rules:fs.readFileSync("firestore.rules","utf8")}});
const uid = "visitor-test", crmId = "crm-test", id = "Abcdef12345678901234";
const visitor = env.authenticatedContext(uid,{email:"visitor@example.com",email_verified:true}).firestore();
const unverified = env.authenticatedContext(uid,{email:"visitor@example.com",email_verified:false}).firestore();
const crm = env.authenticatedContext(crmId,{email:"crm@example.com",email_verified:true}).firestore();
const outsider = env.authenticatedContext("outsider",{email_verified:true}).firestore();
const anon = env.unauthenticatedContext().firestore();
const demand = {creatorUid:uid,creatorName:"Asha Sharma",verification:"email",source:"visitor",status:"open",
  purpose:"Buy",propertyType:"Flat",size:1200,sizeUnit:"sq ft",budget:5000000,
  locationLabel:"Jaipur",latCell:2691,lngCell:7579};
const draft = db => doc(db,"visitorDemandDrafts",uid);
const market = db => doc(db,"marketDemands",id);
const publicData = d => ({...d,createdAt:serverTimestamp()});
const cardData = d => Object.fromEntries(["purpose","propertyType","size","sizeUnit","budget","locationLabel","latCell","lngCell","verification","source","status","createdAt"].map(k=>[k,d[k]]));
try {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(),"sellerProfiles","seller-test"),{firstPropertyId:"test",createdAt:serverTimestamp()});
    await setDoc(doc(ctx.firestore(),"users",crmId),{uid:crmId,name:"CRM Agent",email:"crm@example.com",role:"crm",status:"approved",emailVerificationRequired:true});
  });
  await assertSucceeds(setDoc(draft(unverified),{demandId:id,demand}));
  await assertFails(getDoc(draft(crm)));
  await assertFails(setDoc(market(unverified),publicData(demand)));
  await assertFails(setDoc(market(visitor),publicData({...demand,email:"visitor@example.com"})));
  await assertFails(setDoc(market(visitor),publicData({...demand,budget:100})));
  const forged=writeBatch(visitor);
  const forgedData=publicData(demand);
  forged.set(market(visitor),forgedData);
  forged.set(doc(visitor,"sellerDemandCards",id),{...cardData(forgedData),creatorName:"Leaked"});
  await assertFails(forged.commit());
  const batch = writeBatch(visitor);
  const published=publicData(demand);
  batch.set(market(visitor),published);
  batch.set(doc(visitor,"sellerDemandCards",id),cardData(published));
  batch.delete(draft(visitor)); await assertSucceeds(batch.commit());
  const seller=env.authenticatedContext("seller-test",{email_verified:true}).firestore();
  const unverifiedSeller=env.authenticatedContext("seller-test",{email_verified:false}).firestore();
  await assertSucceeds(getDoc(doc(seller,"sellerDemandCards",id)));
  await assertSucceeds(getDocs(collection(seller,"sellerDemandCards")));
  await assertFails(getDoc(market(seller)));
  await assertFails(getDoc(doc(unverifiedSeller,"sellerDemandCards",id)));
  await assertFails(getDoc(doc(outsider,"sellerDemandCards",id)));
  await assertFails(getDoc(doc(anon,"sellerDemandCards",id)));
  await assertFails(setDoc(doc(visitor,"sellerDemandCards",id),{...cardData(published),creatorName:"Leaked"}));
  await assertSucceeds(getDoc(market(crm)));
  await assertSucceeds(getDocs(collection(crm,"marketDemands")));
  await assertFails(getDoc(market(anon))); await assertFails(getDoc(market(outsider)));
  await assertFails(setDoc(market(visitor),publicData(demand)));
  const crmId2 = "Xbcdef12345678901234";
  const crmDemand = {...demand,creatorUid:crmId,creatorName:"CRM Agent",source:"crm"};
  const lead = {customerName:"Private Customer",phone:"9876543210",email:"",enquiryType:"buyer",
    propertyLocation:"Private address",budget:"5000000",message:"Private notes",source:"crm",status:"new",
    assignedTo:"unassigned",assignedAgentName:"Unassigned",followUpDate:"",remarks:"",
    createdBy:crmId,createdByName:"CRM Agent",createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  await assertFails(setDoc(doc(crm,"marketDemands",crmId2),publicData(crmDemand)));
  const cb = writeBatch(crm);
  cb.set(doc(crm,"leads",crmId2),lead); cb.set(doc(crm,"marketDemands",crmId2),publicData(crmDemand));
  await assertSucceeds(cb.commit());
  await assertFails(getDoc(doc(outsider,"leads",crmId2)));
  console.log("PASS verified demand privacy, access, duplicate and atomic CRM checks");
} finally { await env.cleanup(); }
