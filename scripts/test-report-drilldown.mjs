import test from "node:test";
import assert from "node:assert/strict";
import {createReportIndex,REPORT_METRICS} from "../report-drilldown.js";
test("report drilldowns preserve consultant attribution and repeated follow-ups",()=>{
 const index=createReportIndex();
 index.add("assigned","a","lead1");index.add("assigned","b","lead2");
 index.add("followups","a","lead1","Monday");index.add("followups","a","lead1","Tuesday");
 index.add("won","a","lead2");index.add("won","b","lead2");
 assert.deepEqual(index.entries("followups","a")[0].details,["Monday","Tuesday"]);
 assert.equal(index.entries("assigned","a")[0].leadId,"lead1");
 assert.equal(index.entries("assigned","b")[0].leadId,"lead2");
 assert.equal(index.entries("won").length,2);
 assert.deepEqual(index.entries("lost","a"),[]);
 assert.ok(REPORT_METRICS.conversion);
});
