import test from "node:test";
import assert from "node:assert/strict";
import {matchBuyerListing, scorePair} from "../smart-match-core.js";
const demand={purpose:"Buy",propertyType:"Flat",size:1200,sizeUnit:"sq ft",budget:5000000,locationLabel:"Mansarovar"};
const listing={purpose:"Buy",kind:"Apartment / Flat",price:4500000,area:"1200 sq ft",locality:"Mansarovar",city:"Jaipur"};
test("matching uses type, purpose, budget and locality",()=>{
 assert.ok(matchBuyerListing(demand,listing)?.areaMatched);
 for (const change of [{purpose:"Rent"},{kind:"Villa"},{price:6000000},{locality:"Vaishali Nagar"}])
  assert.equal(matchBuyerListing(demand,{...listing,...change}),null);
});
test("area units are converted and unknown sizes are not claimed",()=>{
 assert.ok(matchBuyerListing({...demand,size:100,sizeUnit:"sq yd"},{...listing,area:"100 gaj"})?.areaMatched);
 assert.equal(matchBuyerListing(demand,{...listing,area:"Details on request"})?.areaMatched,false);
});
test("rent and city-wide searches work",()=>{
 assert.ok(matchBuyerListing({...demand,purpose:"Rent",locationLabel:"Jaipur"},{...listing,purpose:"Rent"}));
 assert.equal(matchBuyerListing({...demand,purpose:"Sell"},listing),null);
});
test("CRM scoring still uses numeric distance",()=>{
 assert.ok(scorePair({preferredRadiusKm:2},{},1).checks.find(c=>c.name==="Distance").matched);
 assert.equal(scorePair({preferredRadiusKm:2},{},3).checks.find(c=>c.name==="Distance").matched,false);
});
test("nearby public localities use the approximate buyer pin",()=>{
 const d={...demand,latCell:2686,lngCell:7576};
 assert.ok(matchBuyerListing(d,{...listing,locality:"Nearby"}, {lat:26.87,lng:75.77})?.distanceKm<5);
 assert.equal(matchBuyerListing(d,listing,{lat:27.2,lng:75.8}),null);
});
