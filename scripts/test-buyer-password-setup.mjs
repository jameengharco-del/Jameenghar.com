import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {saveBuyerPassword} from "../buyer-password-setup.js";

const error = code => Object.assign(new Error(code), {code});
test("saves normally without reauthentication", async () => {
  let calls = 0;
  assert.equal(await saveBuyerPassword({user:{uid:"u"}, password:"new", updatePassword:async()=>{}, reauthenticate:async()=>calls++}), true);
  assert.equal(calls, 0);
});
test("renews a recent-login session using the in-memory credential", async () => {
  const calls=[];
  assert.equal(await saveBuyerPassword({user:{uid:"u"}, password:"new", temporaryPassword:"temporary",
    updatePassword:async()=>{calls.push("update"); if(calls.length===1) throw error("auth/requires-recent-login");},
    reauthenticate:async(u,p)=>{assert.equal(u.uid,"u"); assert.equal(p,"temporary"); calls.push("reauth");}}),true);
  assert.deepEqual(calls,["update","reauth","update"]);
});
test("missing or invalid temporary credentials use secure recovery", async () => {
  for (const temporaryPassword of [null,"expired"]) {
    assert.equal(await saveBuyerPassword({user:{},password:"new",temporaryPassword,
      updatePassword:async()=>{throw error("auth/requires-recent-login");},
      reauthenticate:async()=>{throw error("auth/invalid-credential");}}),false);
  }
});
test("unrelated errors are preserved", async () => {
  await assert.rejects(saveBuyerPassword({user:{},password:"new",updatePassword:async()=>{throw error("auth/network-request-failed");}}),{code:"auth/network-request-failed"});
});
test("setup preserves verified draft and redirects to buyer dashboard", () => {
  const s=readFileSync(new URL("../visitor-demand.js",import.meta.url),"utf8");
  assert.match(s,/await finishPending\(user\)/);
  assert.match(s,/location\.replace\(new URL\("\.\/\?buyer=1"/);
  assert.match(s,/temporaryCredential = null/);
  assert.match(s,/demand=resume/);
});
