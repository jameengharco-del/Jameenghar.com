import test from "node:test";
import assert from "node:assert/strict";
import {sharesContact} from "../contact-guard.js";
test("reject contact details",()=>{
 for(const text of ["9873813961","98 73 81 39 61","a@example.com","https://example.com","WhatsApp number: hello"])assert.equal(sharesContact(text),true,text);
});
test("allow property discussion",()=>{
 for(const text of ["Plot 40 x 30 ft","Budget is 50 lakh","Can we arrange a visit?"])assert.equal(sharesContact(text),false,text);
});
