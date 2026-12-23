import test from "node:test";
import assert from "node:assert/strict";
import {normalizeActivity,filterActivity,csvForActivity,dayStart,todayIST,safeText} from "../owner-activity-data.js";
const stamp=ms=>({toMillis:()=>ms});
const time=Date.parse("2026-12-23T10:00:00+05:30");
test("normalizes source records without exposing private fields",()=>{
 const r=normalizeActivity("marketplaceProperties","p1",{updatedAt:stamp(time),title:"Plot",status:"pending_verification",proofDocumentId:"private-id",mapPin:"secret",phone:"secret"});
 assert.equal(r.category,"Listings");assert.equal(r.status,"pending_verification");
 assert.ok(!JSON.stringify(r).includes("secret"));
 assert.equal(normalizeActivity("unknown","x",{}),null);
});
test("filters by account, category, status and inclusive IST dates",()=>{
 const a=normalizeActivity("marketDemands","a",{creatorUid:"u1",creatorName:"Asha",source:"visitor",status:"open",createdAt:stamp(time)});
 const b=normalizeActivity("sellerListingDrafts","u2",{updatedAt:stamp(time-86400000)});
 assert.equal(dayStart("2026-12-23"),Date.parse("2026-12-23T00:00:00+05:30"));
 assert.equal(todayIST(time),"2026-12-23");
 assert.deepEqual(filterActivity([a,b],{side:"buyer",category:"Requirements",status:"open",from:"2026-12-23",to:"2026-12-23",search:"asha"}),[a]);
 assert.deepEqual(filterActivity([a,b],{actor:"u2"}),[b]);
});
test("CSV hides contact details and prevents spreadsheet formula injection",()=>{
 const r=normalizeActivity("marketDemands","id",{creatorUid:"uid",creatorName:"=1+1",source:"visitor",createdAt:stamp(time)});
 const csv=csvForActivity([r]);assert.ok(csv.includes("'=1+1"));
 assert.equal(safeText("Call 9873813961 or a@example.com"),"Call [hidden] or [hidden]");
});
