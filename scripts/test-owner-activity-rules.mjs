import {initializeTestEnvironment,assertSucceeds,assertFails} from "@firebase/rules-unit-testing";
import {doc,setDoc,getDoc,getDocs,collection,updateDoc,serverTimestamp} from "firebase/firestore";
import {readFileSync} from "node:fs";
const env=await initializeTestEnvironment({projectId:"demo-jameenghar",firestore:{host:"127.0.0.1",port:8080,rules:readFileSync("firestore.rules","utf8")}});
const buyer=env.authenticatedContext("buyer-a",{email_verified:true}).firestore();
const other=env.authenticatedContext("other",{email_verified:true}).firestore();
const unverified=env.authenticatedContext("unverified",{email_verified:false}).firestore();
const owner=env.authenticatedContext("P46WrdzpVWVHVC4t6vqIOYcZfxC3",{email_verified:true}).firestore();
const event={actorUid:"buyer-a",side:"buyer",action:"save_property",targetId:"abcdefghijklmnopqrst",createdAt:serverTimestamp()};
try{
 await env.clearFirestore();
 const ref=doc(buyer,"ownerActivity","event1");
 await assertSucceeds(setDoc(ref,event));
 await assertFails(getDoc(ref));
 await assertFails(getDocs(collection(other,"ownerActivity")));
 await assertSucceeds(getDoc(doc(owner,"ownerActivity","event1")));
 await assertFails(setDoc(doc(other,"ownerActivity","forged"),event));
 await assertFails(setDoc(doc(unverified,"ownerActivity","unverified"),{...event,actorUid:"unverified"}));
 await assertFails(setDoc(doc(buyer,"ownerActivity","badaction"),{...event,action:"send_private_message"}));
 await assertFails(setDoc(doc(buyer,"ownerActivity","badtarget"),{...event,targetId:"person@example.com"}));
 await assertFails(setDoc(doc(buyer,"ownerActivity","extra"),{...event,text:"private"}));
 await assertFails(updateDoc(ref,{action:"view_property"}));
 await assertSucceeds(setDoc(doc(buyer,"ownerActivity","section"),{...event,action:"open_section",targetId:"planet"}));
 await assertFails(setDoc(doc(buyer,"ownerActivity","sectionbad"),{...event,action:"open_section",targetId:"private note"}));
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();await setDoc(doc(db,"marketConversations","thread"),{sellerUid:"seller",demandId:"demand",createdAt:serverTimestamp()});
  await setDoc(doc(db,"marketConversations","thread","messages","msg"),{senderUid:"seller",text:"Private",createdAt:serverTimestamp()});
 });
 await assertSucceeds(getDoc(doc(owner,"marketConversations","thread")));
 await assertFails(getDoc(doc(owner,"marketConversations","thread","messages","msg")));
 console.log("PASS owner activity privacy and access boundaries");
}finally{await env.cleanup();}
