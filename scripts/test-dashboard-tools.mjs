import test from "node:test";
import assert from "node:assert/strict";
import {toggleCompare,recordRecent,filterProperties} from "../dashboard-tools.js";
test("compare is limited to three and can remove an existing listing",()=>{
 const a=toggleCompare(["a","b"],"c");assert.deepEqual(a.ids,["a","b","c"]);
 assert.equal(toggleCompare(a.ids,"d").full,true);
 assert.deepEqual(toggleCompare(a.ids,"b").ids,["a","c"]);
 assert.deepEqual(toggleCompare(["a","a"],"b").ids,["a","b"]);
});
test("recent history is deduplicated, newest first and bounded",()=>{
 assert.deepEqual(recordRecent(["a","b","c"],"b",2),["b","a"]);
 assert.deepEqual(recordRecent(["a"],""),["a"]);
});
test("seller property status and locality filters combine",()=>{
 const p=[{title:"Villa",locality:"Sanganer",status:"active"},{title:"Plot",city:"Jaipur",status:"pending_verification"},{title:"Flat",status:"rejected"}];
 assert.equal(filterProperties(p,"SANGANER","active").length,1);
 assert.equal(filterProperties(p,"Jaipur","pending").length,1);
 assert.equal(filterProperties(p,"Villa","rejected").length,0);
});
