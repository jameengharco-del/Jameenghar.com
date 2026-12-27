import {collection,query,limit,getDocsFromServer} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {encryptBackup,decryptBackup} from "./backup-crypto.js?v=1";
export const CORE_COLLECTIONS=["properties","marketplaceProperties","marketplacePrivate","marketDemands","sellerListingDrafts","sellerIdentity","leads","socialPublishing"];
export function serializeValue(value){
 if(value&&typeof value.toMillis==="function"&&typeof value.seconds==="number")return {__type:"timestamp",seconds:value.seconds,nanoseconds:value.nanoseconds};
 if(value&&typeof value.path==="string"&&value.type==="document")return {__type:"reference",path:value.path};
 if(Array.isArray(value))return value.map(serializeValue);
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,serializeValue(v)]));
 return value;
}
export async function encryptCoreBackup(db,ownerUid,passphrase){
 if(ownerUid!=="P46WrdzpVWVHVC4t6vqIOYcZfxC3"||passphrase.length<12||!crypto.subtle)throw Error("Secure backup is unavailable.");
 const collections={};
 for(const name of CORE_COLLECTIONS){
  const snap=await getDocsFromServer(query(collection(db,name),limit(1001)));
  if(snap.size>1000)throw Error("Collection exceeds the 1,000-record safety limit: "+name);
  collections[name]=snap.docs.map(s=>({id:s.id,data:serializeValue(s.data())}));
 }
 const payload={version:1,createdAt:new Date().toISOString(),collections};
 const file=await encryptBackup(payload,passphrase);
 const restored=await decryptBackup(JSON.parse(JSON.stringify(file)),passphrase);
 if(JSON.stringify(restored)!==JSON.stringify(payload))throw Error("Backup verification failed.");
 return file;
}
