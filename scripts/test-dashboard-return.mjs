import test from "node:test";
import assert from "node:assert/strict";
import {rememberDashboard,chooseDashboard,dashboardPath,mayAutoOpen} from "../dashboard-return.js";
function store(){const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};}
test("buyer and seller return to their verified available dashboard",()=>{
 const s=store();
 assert.equal(chooseDashboard("a",{buyer:true},s),"buyer");
 assert.equal(chooseDashboard("a",{seller:true,sellerProfile:true},s),"seller");
 assert.equal(chooseDashboard("a",{},s),null);
 assert.equal(dashboardPath("buyer"),"/?buyer=1");
 assert.equal(dashboardPath("seller"),"/seller-dashboard.html");
});
test("last used role is per account and cannot grant access",()=>{
 const s=store();rememberDashboard("a","seller",s);
 assert.equal(chooseDashboard("a",{buyer:true,seller:true},s),"seller");
 assert.equal(chooseDashboard("a",{buyer:true,seller:false},s),"buyer");
 assert.equal(chooseDashboard("b",{buyer:true,seller:true},s),"buyer");
 rememberDashboard("a","buyer",s);
 assert.equal(chooseDashboard("a",{buyer:true,seller:true,sellerProfile:true},s),"buyer");
});
test("explicit public, property, login and notification links remain usable",()=>{
 for(const path of ["/?website=1","/?buyer=1","/?startBuyer=1","/?property=abc","/#properties","/seller-dashboard.html"])
  assert.equal(mayAutoOpen(new URL(path,"https://jameenghar.com")),false,path);
 for(const path of ["/","/index.html","/?utm_source=example"])
  assert.equal(mayAutoOpen(new URL(path,"https://jameenghar.com")),true,path);
});
test("storage failures do not block the fallback",()=>{
 const s={getItem(){throw Error()},setItem(){throw Error()}};
 rememberDashboard("a","seller",s);
 assert.equal(chooseDashboard("a",{buyer:true},s),"buyer");
});
