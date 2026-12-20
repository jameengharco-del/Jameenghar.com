import test from "node:test";
import assert from "node:assert/strict";
import {readDimensions,dimensionText} from "../property-dimensions.js";
import notifier,{ownerMatch} from "../notifier/worker.js";
test("dimensions are optional and validated as a pair",()=>{
 assert.deepEqual(readDimensions({}),{});
 assert.deepEqual(readDimensions({plotLength:"40",plotWidth:"30",dimensionUnit:"ft"}),{plotLength:40,plotWidth:30,dimensionUnit:"ft"});
 for(const d of [{plotLength:"40"},{plotLength:"-1",plotWidth:"2",dimensionUnit:"ft"},{plotLength:"1",plotWidth:"2",dimensionUnit:"yards"}])assert.throws(()=>readDimensions(d));
 assert.equal(dimensionText({plotLength:40,plotWidth:30,dimensionUnit:"ft"}),"Length × width · 40 × 30 ft");
});
test("notifier refuses unconfigured and foreign origins",async()=>{
 const foreign=await notifier.fetch(new Request("https://example.com/config",{headers:{Origin:"https://evil.example"}}),{});
 assert.equal(foreign.status,403);
 const off=await notifier.fetch(new Request("https://example.com/config",{headers:{Origin:"https://jameenghar.com"}}),{PUSH_ENABLED:"false"});
 assert.equal(off.status,503);
});
test("owner alerts require a published listing and a nearby pin",()=>{
 const d={purpose:"Buy",propertyType:"Plot",size:1000,sizeUnit:"sq ft",budget:5000000,locationLabel:"Jaipur",latCell:2691,lngCell:7579};
 const p={status:"active",propertyType:"Plot",transactionType:"sale",askingPrice:4000000,area:1000,areaUnit:"Sq Ft",locality:"Jaipur",city:"Jaipur"};
 assert.equal(ownerMatch(d,{...p,status:"pending_verification"},"https://www.google.com/maps?q=26.91,75.79"),false);
 assert.equal(ownerMatch(d,p,"https://www.google.com/maps?q=28.61,77.20"),false);
 assert.equal(ownerMatch(d,p,""),false);
 assert.equal(ownerMatch(d,p,"https://www.google.com/maps?q=26.91,75.79"),true);
});
