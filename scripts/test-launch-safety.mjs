import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {isDemoListing,isPublicListing,similarListings} from "../launch-safety.js";
import {encryptBackup,decryptBackup} from "../backup-crypto.js";
test("only published verified non-demo listings are public",()=>{
 assert.equal(isPublicListing({isPublished:true,verified:true}),true);
 for(const p of [{isPublished:true},{verified:true},{isPublished:true,verified:true,demoTestOnly:true},{isPublished:true,verified:true,isDemo:true},{isPublished:true,verified:true,title:"DEMO ONLY — test"}])assert.equal(isPublicListing(p),false);
 assert.equal(isDemoListing({title:"Demo home"}),false);
 assert.equal(isPublicListing({isPublished:true,verified:true,title:"Test Property Jaipur"}),false);
});
test("duplicate suggestions exclude self, demos and different localities",()=>{
 const p={title:"Garden flat",city:"Jaipur",locality:"Sanganer",propertyType:"Flat",transactionType:"sale",area:100,areaUnit:"gaj",askingPrice:1000000};
 const rows=[{id:"a",data:p},{id:"b",data:{...p,area:103}},{id:"c",data:{...p,locality:"Mansarovar"}},{id:"d",data:{...p,isDemo:true}}];
 assert.deepEqual(similarListings({...p,id:"a"},rows).map(x=>x.id),["b"]);
});
test("encrypted backup authenticates and rejects wrong passwords and tampering",async()=>{
 const payload={version:1,collections:{properties:[{id:"a",data:{private:"test"}}]}};
 const file=await encryptBackup(payload,"test-only-passphrase");
 assert.equal(JSON.stringify(file).includes('"private"'),false);
 assert.deepEqual(await decryptBackup(file,"test-only-passphrase"),payload);
 await assert.rejects(decryptBackup(file,"wrong-test-passphrase"));
 const data=Buffer.from(file.data,"base64");data[0]^=1;
 await assert.rejects(decryptBackup({...file,data:data.toString("base64")},"test-only-passphrase"));
 await assert.rejects(encryptBackup(payload,"short"));
});
test("homepage contains no hardcoded starter listings",async()=>{
 const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
 assert.match(html,/isPublicListing\(d\.data\(\)\)/);
 assert.match(html,/No reviewed listings match/);
});
test("price hints require comparable active listings and never reject a listing",async()=>{
 const {priceReviewHint}=await import("../launch-safety.js");
 const p={id:"new",city:"Jaipur",locality:"Sanganer",propertyType:"Plot",transactionType:"sale",area:100,areaUnit:"gaj",askingPrice:4000000};
 const rows=[1,2,3].map(id=>({id:String(id),data:{...p,status:"active",askingPrice:1000000}}));
 assert.equal(priceReviewHint(p,rows.slice(0,2)),null);
 assert.deepEqual(priceReviewHint(p,rows),{direction:"above",comparables:3});
 assert.equal(priceReviewHint({...p,askingPrice:1000000},rows),null);
});
