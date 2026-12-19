import fs from "node:fs";
import {initializeTestEnvironment,assertSucceeds,assertFails} from "@firebase/rules-unit-testing";
import {doc,getDoc,setDoc,updateDoc,writeBatch,serverTimestamp} from "firebase/firestore";
const env=await initializeTestEnvironment({projectId:"demo-jameenghar",firestore:{host:"127.0.0.1",port:8080,rules:fs.readFileSync("firestore.rules","utf8")}});
const db=env.authenticatedContext("buyer-a",{email_verified:true,email:"buyer@example.com"}).firestore();
const other=env.authenticatedContext("buyer-b",{email_verified:true,email:"other@example.com"}).firestore();
const unverified=env.authenticatedContext("unverified",{email_verified:false,email:"unverified@example.com"}).firestore();
const propertyId="abcdefghijklmnopqrst",proofId="abcdefghijklmnopqrstu";
const permit=doc(db,"sellerUploadPermits","buyer-a");
const proof={recordType:"seller_property",recordId:propertyId,declaredListerType:"owner",createdBy:"buyer-a",createdByName:"Asha Sharma",contactEmail:"buyer@example.com",mapPin:"https://maps.google.com/example",proofFileId:"file",proofFilePath:"/private/property-proofs/file.jpg",proofFileSize:100,proofMimeType:"image/jpeg",proofStatus:"pending",createdAt:serverTimestamp()};
const property={title:"House",transactionType:"sale",propertyType:"Independent House",city:"Jaipur",locality:"Mansarovar",approxArea:"Mansarovar, Jaipur",askingPrice:5000000,area:1000,areaUnit:"Sq Ft",facing:"",roadWidth:"",photoUrls:["https://ik.imagekit.io/a.jpg","https://ik.imagekit.io/b.jpg"],photoTypes:["front","interior"],videoUrl:"https://ik.imagekit.io/v.mp4",videoDurationSeconds:20,videoFileSize:1000,photoCount:2,proofStatus:"pending",proofDocumentId:proofId,status:"pending_verification",createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
try{
 await env.clearFirestore();
 await assertFails(setDoc(doc(unverified,"sellerUploadPermits","unverified"),{issuedAt:serverTimestamp(),scanUsed:false,mediaCount:0,proofCount:0}));
 await assertFails(setDoc(doc(db,"sellerProfiles","buyer-a"),{firstPropertyId:propertyId,createdAt:serverTimestamp()}));
 await assertSucceeds(setDoc(permit,{issuedAt:serverTimestamp(),scanUsed:false,mediaCount:0,proofCount:0}));
 await assertFails(setDoc(permit,{issuedAt:serverTimestamp(),scanUsed:false,mediaCount:0,proofCount:0}));
 await assertSucceeds(updateDoc(permit,{mediaCount:1}));
 await assertFails(updateDoc(permit,{mediaCount:0}));
 await assertSucceeds(updateDoc(permit,{proofCount:1}));
 await assertFails(updateDoc(permit,{proofCount:2}));
 await assertSucceeds(updateDoc(permit,{mediaCount:2}));
 await assertSucceeds(updateDoc(permit,{mediaCount:3}));
 await assertSucceeds(updateDoc(permit,{scanUsed:true}));
 await assertFails(updateDoc(permit,{scanUsed:false}));
 const batch=writeBatch(db);
 batch.set(doc(db,"marketplacePrivate",proofId),proof);
 batch.set(doc(db,"marketplaceProperties",propertyId),property);
 batch.set(doc(db,"sellerApplications",propertyId),{sellerUid:"buyer-a",propertyId,createdAt:serverTimestamp()});
 batch.set(doc(db,"sellerProfiles","buyer-a"),{firstPropertyId:propertyId,createdAt:serverTimestamp()});
 await assertSucceeds(batch.commit());
 await assertSucceeds(getDoc(doc(db,"sellerProfiles","buyer-a")));
 await assertSucceeds(getDoc(doc(db,"marketplaceProperties",propertyId)));
 await assertFails(getDoc(doc(other,"marketplaceProperties",propertyId)));
 await assertFails(getDoc(doc(db,"marketplacePrivate",proofId)));
 await assertFails(getDoc(doc(other,"sellerProfiles","buyer-a")));
 await assertFails(updateDoc(doc(db,"marketplaceProperties",propertyId),{status:"active"}));
 const autoId="zzzzzzzzzzzzzzzzzzzz",autoProof="yyyyyyyyyyyyyyyyyyyyy";
 const denied=writeBatch(db);
 denied.set(doc(db,"marketplacePrivate",autoProof),{...proof,recordId:autoId});
 denied.set(doc(db,"marketplaceProperties",autoId),{...property,proofDocumentId:autoProof,status:"active"});
 await assertFails(denied.commit());
 const auto=writeBatch(db);
 auto.set(doc(db,"marketplacePrivate",autoProof),{...proof,recordId:autoId});
 auto.set(doc(db,"marketplaceProperties",autoId),{...property,proofDocumentId:autoProof,status:"active"});
 auto.update(permit,{submittedPropertyId:autoId});
 const publicListing={title:property.title,transactionType:property.transactionType,propertyType:property.propertyType,
 city:property.city,locality:property.locality,price:property.askingPrice,area:property.area,areaUnit:property.areaUnit,
 facing:property.facing,roadWidth:property.roadWidth,photoUrls:property.photoUrls,photoTypes:property.photoTypes,
 videoUrl:property.videoUrl,videoDurationSeconds:property.videoDurationSeconds,isPublished:true,
 source:"verified-seller",sourceMarketplacePropertyId:autoId,publishedAt:serverTimestamp()};
 auto.set(doc(db,"properties","smart_"+autoId),publicListing);
 auto.set(doc(db,"sellerApplications",autoId),{sellerUid:"buyer-a",propertyId:autoId,createdAt:serverTimestamp()});
 await assertSucceeds(auto.commit());
 await assertFails(updateDoc(permit,{submittedPropertyId:"xxxxxxxxxxxxxxxxxxxx"}));
 await assertFails(setDoc(doc(other,"properties","smart_"+autoId),{...publicListing,title:"Forged"}));
 await assertFails(setDoc(doc(db,"properties","smart_"+autoId),{...publicListing,title:"Forged"}));
 await assertFails(setDoc(doc(db,"users","buyer-a"),{role:"crm",status:"approved"}));
 console.log("PASS seller onboarding, private proof, ownership and approval boundaries");
}finally{await env.cleanup();}
