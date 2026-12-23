import test from "node:test";
import assert from "node:assert/strict";
import {ACTIVITY_ACTIONS,ACTIVITY_LABELS,validActivityTarget} from "../owner-activity-types.js";
test("activity actions have labels and do not accept private text as references",()=>{
 for(const actions of Object.values(ACTIVITY_ACTIONS))for(const a of actions)assert.ok(ACTIVITY_LABELS[a],a);
 assert.ok(validActivityTarget("open_section","planet"));
 assert.ok(!validActivityTarget("open_section","private note"));
 assert.ok(validActivityTarget("save_property","abcdefghijklmnopqrst"));
 assert.ok(!validActivityTarget("save_property","person@example.com"));
 assert.ok(!validActivityTarget("save_property","+919876543210"));
});
