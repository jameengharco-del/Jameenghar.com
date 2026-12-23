import test from "node:test";
import assert from "node:assert/strict";
import {ownerRecordView} from "../owner-record-browser.js";
test("buyer preview and detail use the selected demand",()=>{
 const v=ownerRecordView({creatorName:"Shubham Sharma",purpose:"Buy",propertyType:"Plot",size:100,sizeUnit:"gaj",budget:5000000,locationLabel:"Sanganer",status:"open",verification:"email"},"marketDemands");
 assert.equal(v.title,"Shubham Sharma");assert.match(v.summary,/Sanganer/);assert.match(v.summary,/50,00,000/);
 assert.deepEqual(v.fields.find(([label])=>label==="Verification"),["Verification","email"]);
});
test("private contact and exact coordinates are excluded from previews and details",()=>{
 const v=ownerRecordView({creatorName:"Buyer",email:"private@example.com",phone:"1234567890",lat:26.12345,lng:75.12345,locationLabel:"Jaipur"},"marketDemands");
 assert.doesNotMatch(JSON.stringify(v),/private@example|1234567890|26\.12345|75\.12345/);
});
test("social records expose per-channel status",()=>{
 const v=ownerRecordView({propertyTitle:"Plot",status:"blocked",channels:{youtube:{status:"failed"}}},"socialPublishing");
 assert.equal(v.title,"Plot");assert.deepEqual(v.fields.find(([l])=>l==="Youtube"),["Youtube","failed"]);
});
