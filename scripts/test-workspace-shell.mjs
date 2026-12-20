import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {spawnSync} from "node:child_process";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("workspace modules have valid syntax",()=>{
 for(const p of ["workspace-shell.js","buyer-workspace.js","admin-workspace.js","buyer-dashboard.js"]){
  const r=spawnSync(process.execPath,["--check",p],{encoding:"utf8"});assert.equal(r.status,0,p+": "+r.stderr);
 }
});
test("buyer and owner navigation retain existing access boundaries",()=>{
 const buyer=read("buyer-workspace.js"),admin=read("admin-workspace.js"),page=read("admin.html");
 for(const v of ["My Planet","My Requirement","Saved Properties","Account Settings"])assert.ok(buyer.includes(v));
 for(const v of ["Lead Management","Account Approvals","Performance Reports","Half Posted"])assert.ok(admin.includes(v));
 assert.ok(page.includes("if(user.uid===OWNER_UID)"));
 assert.ok(page.includes("mountAdminWorkspace(db)"));
 assert.ok(!buyer.includes("marketplacePrivate"));
});
