import {collection,query,where,orderBy,documentId,limit,startAfter,getDocs,doc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {isDemoListing,isPublicListing} from "./launch-safety.js?v=2";
import {encryptCoreBackup,CORE_COLLECTIONS} from "./private-core-backup.js?v=1";
import {decryptBackup} from "./backup-crypto.js?v=1";
const checks=[
 ["buyer","Buyer registration, email verification, password reset and matching tested"],
 ["seller","Seller submission and Owner review tested with a genuine listing"],
 ["chat","Buyer and Seller chat, email and phone delivery tested on real devices"],
 ["privacy","Private pins, documents and account access checked with separate accounts"],
 ["mobile","Android, iPhone and slow connection checked"],
 ["legal","Privacy, terms, grievance contact and applicable RERA obligations reviewed"],
 ["recovery","Recovery procedure and protected backup tested in a separate environment"]
];
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function button(text,fn){const b=el("button",text);b.type="button";b.className="oc-action";b.onclick=fn;return b;}
export function mountLaunchReadiness(root,db,auth){
 root.replaceChildren();root.classList.add("owner-control");let alive=true,records=[],busy=false;
 root.append(el("div","JAMEENGHAR · LAUNCH CHECKS"),el("h2","Launch Readiness"),el("p","Live listing checks and Owner sign-off. Manual checks are saved only on this browser."));
 const status=el("p","Loading published listings…"),counts=el("div"),manual=el("section"),actions=el("div");
 status.setAttribute("role","status");root.append(counts,actions,status,manual);
 const refresh=button("Refresh listing checks",()=>scan()),hide=button("Unpublish flagged demo listings",unpublish);
 hide.disabled=true;actions.append(refresh,hide);
 async function scan(){
  refresh.disabled=true;hide.disabled=true;status.textContent="Checking published listings…";
  try{
   const found=[];let last=null,complete=false;
   for(let page=0;page<20;page++){
    const parts=[where("isPublished","==",true),orderBy(documentId()),limit(100)];
    if(last)parts.push(startAfter(last));
    const snap=await getDocs(query(collection(db,"properties"),...parts));
    found.push(...snap.docs.map(s=>({id:s.id,data:s.data()})));
    if(snap.size<100){complete=true;break;}last=snap.docs.at(-1);
   }
   if(!alive)return;records=found;const real=found.filter(r=>isPublicListing(r.data)),demo=found.filter(r=>isDemoListing(r.data));
   counts.replaceChildren(el("p","Reviewed public listings found · "+real.length),el("p","Flagged published demo listings · "+demo.length),
    el("p","Published listings without verified status · "+found.filter(r=>!isDemoListing(r.data)&&!isPublicListing(r.data)).length));
   if(demo.length){const list=el("ul");for(const r of demo.slice(0,30))list.append(el("li",String(r.data.title||"Untitled")+" · "+r.id));counts.append(el("p","Flagged titles for review"),list);}
   hide.disabled=!demo.length;status.textContent=complete?"Listing scan complete.":"Scan reached 2,000 records. Additional records need review.";
  }catch{if(alive)status.textContent="Could not check listings. Check Owner access and retry.";}
  finally{refresh.disabled=false;}
 }
 async function unpublish(){
  if(busy||!auth.currentUser)return;const demo=records.filter(r=>isDemoListing(r.data));
  if(!demo.length||!confirm("Unpublish "+demo.length+" flagged demo listing(s)? Records will be retained."))return;
  busy=true;hide.disabled=true;refresh.disabled=true;let n=0;
  try{
   for(const r of demo){const changed=await runTransaction(db,async tx=>{
    const ref=doc(db,"properties",r.id),s=await tx.get(ref);
    if(!s.exists()||!s.data().isPublished||!isDemoListing(s.data()))return false;
    tx.update(ref,{isPublished:false,unpublishedAt:serverTimestamp(),unpublishedBy:auth.currentUser.uid});return true;
   });if(changed)n++;}
   await scan();status.textContent=n+" flagged demo listing(s) unpublished. Records retained.";
  }catch{status.textContent="Stopped after "+n+" updates. Refresh to check remaining records.";}
  finally{busy=false;refresh.disabled=false;}
 }
 manual.append(el("h3","Manual launch checks"));
 const key="jgh-launch-checks:"+auth.currentUser?.uid;let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}");}catch{}
 for(const [id,label] of checks){
  const line=el("label"),input=el("input");input.type="checkbox";input.checked=saved[id]===true;
  input.onchange=()=>{saved[id]=input.checked;try{localStorage.setItem(key,JSON.stringify(saved));}catch{}};
  line.append(input,document.createTextNode(" "+label));manual.append(line);
 }
 const ops=el("section"),opsStatus=el("p");opsStatus.setAttribute("role","status");
 ops.append(el("h3","Operational review"),el("p","Review stored social workflow failures and blocked jobs. Notification delivery needs a device test."));
 const refreshOps=button("Check stored workflow alerts",async()=>{
  refreshOps.disabled=true;opsStatus.textContent="Checking stored alerts…";
  try{
   const qs=[["status","failed"],["status","blocked"],["autoWorkflowStatus","blocked"]];
   const results=await Promise.all(qs.map(([field,value])=>getDocs(query(collection(db,"socialPublishing"),where(field,"==",value),limit(50)))));
   const ids=new Set(results.flatMap(s=>s.docs.map(d=>d.id)));
   opsStatus.textContent=ids.size+" unique failed or blocked social jobs found in the first 50 per status. Review Social Publishing for details.";
  }catch{opsStatus.textContent="Could not check stored alerts. Verify Owner access and retry.";}
  finally{refreshOps.disabled=false;}
 });
 ops.append(refreshOps,opsStatus);
 for(const [label,hash] of [["Open Social Publishing","#publishing"],["Open notification delivery tests","#notifications"]]){
  const a=el("a",label);a.href=hash;a.style.marginRight="12px";ops.append(a);
 }root.append(ops);
 const links=el("p");for(const [label,url] of [["Privacy","/privacy.html"],["Terms","/terms.html"],["Support","/contact.html"]]){
  const a=el("a",label);a.href=url;a.style.marginRight="12px";links.append(a);
 }root.append(links);
 const backup=el("section"),pass=el("input"),confirmPass=el("input"),backupStatus=el("p");
 backup.append(el("h3","Encrypted core-data backup"),el("p","Downloads selected Firestore collections to this device. Excludes authentication accounts, subcollections and media files. Keep the passphrase securely; it cannot be recovered."));
 for(const [input,label] of [[pass,"Backup passphrase"],[confirmPass,"Confirm passphrase"]]){
  input.type="password";input.autocomplete="new-password";input.minLength=12;input.placeholder=label;input.setAttribute("aria-label",label);backup.append(input);
 }
 const session=el("p"),verifyStatus=el("p"),inputFile=el("input");
 inputFile.type="file";inputFile.accept=".jghbackup";inputFile.setAttribute("aria-label","Choose encrypted backup to check");
 const verifyButton=button("Test recovery locally",async()=>{
  const file=inputFile.files?.[0],secret=pass.value;
  if(!file||file.size>64000000||secret.length<12){verifyStatus.textContent="Choose a backup up to 64 MB and enter its passphrase.";return}
  verifyButton.disabled=true;
  try{
   const payload=await decryptBackup(JSON.parse(await file.text()),secret);
   const rows=checkCore(payload);
   verifyStatus.textContent="Decryption verified. "+rows+" records across "+CORE_COLLECTIONS.length+" collections. No database changes.";
  }catch{verifyStatus.textContent="Verification failed. Check the passphrase and file."}
  finally{verifyButton.disabled=false;pass.value=confirmPass.value=""}
 });
 let timer=null,sessionKey="",directory=null,running=false;
 function halt(){
  clearInterval(timer);timer=null;sessionKey="";directory=null;
  stop.disabled=true;start.disabled=false;session.textContent="Scheduled backup off.";
 }
 async function saveCopy(){
  if(running||!directory)return;
  const target=directory,secret=sessionKey,owner=auth.currentUser?.uid;
  running=true;
  try{
   if(!alive||!owner)throw Error();
   const file=await encryptCoreBackup(db,owner,secret);
   const bytes=JSON.stringify(file);
   if(bytes.length>64000000||!alive||directory!==target||auth.currentUser?.uid!==owner)throw Error();
   checkCore(await decryptBackup(file,secret));
   if(!alive||directory!==target||auth.currentUser?.uid!==owner)throw Error();
   const handle=await target.getFileHandle("jameenghar-core-"+new Date().toISOString().slice(0,10)+"-"+crypto.randomUUID()+".jghbackup",{create:true});
   const stream=await handle.createWritable();
   await stream.write(bytes);await stream.close();
   if(await (await handle.getFile()).text()!==bytes)throw Error();
   if(target===directory)session.textContent="Verified copy saved "+new Date().toLocaleString()+". Next attempt in 24 hours while this panel stays open.";
  }catch{if(target===directory){halt();session.textContent="Backup stopped. Check folder access, disk space, sign-in and available quota."}}
  finally{running=false}
 }
 const start=button("Choose folder and start daily backups",async()=>{
  const secret=pass.value;
  if(secret.length<12||secret!==confirmPass.value){session.textContent="Enter matching passphrases of at least 12 characters.";return}
  start.disabled=true;
  try{
   const folder=await window.showDirectoryPicker({mode:"readwrite"});
   if(!alive)return;
   directory=folder;sessionKey=secret;pass.value=confirmPass.value="";
   stop.disabled=false;session.textContent="Creating a verified copy…";
   timer=setInterval(saveCopy,86400000);await saveCopy();
  }catch{halt()}
 });
 const stop=button("Stop daily backups",halt);stop.disabled=true;
 if(window.showDirectoryPicker)backup.append(el("p","Optional daily export starts now and runs only while this Owner panel stays open. Choose a private folder with enough space. Uses Firestore reads. Passphrase held in memory only."),start,stop,session);
 const exportButton=button("Download encrypted core backup",async()=>{
  if(pass.value.length<12||pass.value!==confirmPass.value){backupStatus.textContent="Enter matching passphrases of at least 12 characters.";return;}
  exportButton.disabled=true;backupStatus.textContent="Reading core collections and encrypting locally…";
  try{
   if(!auth.currentUser)throw Error("Sign in again.");
   const encrypted=await encryptCoreBackup(db,auth.currentUser.uid,pass.value);
   const url=URL.createObjectURL(new Blob([JSON.stringify(encrypted)],{type:"application/json"})),a=el("a");
   a.href=url;a.download="jameenghar-core-"+new Date().toISOString().slice(0,10)+".jghbackup";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   backupStatus.textContent="Encrypted backup downloaded. Store it securely and test recovery offline.";
  }catch(e){backupStatus.textContent="Backup stopped. No complete backup was produced. "+(e.message||"");}
  finally{pass.value=confirmPass.value="";exportButton.disabled=false;}
 });
 backupStatus.setAttribute("role","status");backup.append(exportButton,backupStatus,el("h4","Check a saved backup without uploading it"),inputFile,verifyButton,verifyStatus);root.append(backup);
 const health=el("p","Checking last website monitor result…");
 health.setAttribute("role","status");
 const report=el("a","View public availability history");
 report.href="https://github.com/jameengharco-del/Jameenghar.com/actions/workflows/jgh-availability.yml";
 report.target="_blank";report.rel="noopener noreferrer";
 root.insertBefore(report,status);root.insertBefore(health,report);
 async function refreshHealth(){
  if(!alive||document.hidden)return;
  try{
   const res=await fetch("https://api.github.com/repos/jameengharco-del/Jameenghar.com/actions/workflows/jgh-availability.yml/runs?branch=main&status=completed&per_page=1",{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8500)});
   if(!res.ok)throw Error();
   const run=(await res.json()).workflow_runs[0];
   const checked=Date.parse(run.updated_at);
   if(!Number.isFinite(checked))throw Error();
   const warning=run.conclusion!=="success"?"Website check failed. Review the public pages.":Date.now()-checked>3*3600000?"Website monitoring is overdue.":"";
   health.textContent=(warning||"Last public page check passed.")+" Checked "+new Date(checked).toLocaleString();
   health.className=warning?"jg-care-alert":"";
   health.setAttribute("role",warning?"alert":"status");
  }catch{health.textContent="Monitor status unavailable. Check the linked history.";health.className="jg-care-alert"}
 }
 void refreshHealth();const monitor=setInterval(refreshHealth,900000);
 void scan();return ()=>{alive=false;clearInterval(monitor);halt();};
}

function checkCore(payload){
 if(payload?.version!==1||!payload.collections)throw Error("Unexpected backup");
 let count=0;
 for(const name of CORE_COLLECTIONS){
  const rows=payload.collections[name];
  if(!Array.isArray(rows)||rows.length>1000||new Set(rows.map(r=>r.id)).size!==rows.length||
   rows.some(r=>typeof r.id!=="string"||!r.id||r.id.includes("/")||!r.data||typeof r.data!=="object"||Array.isArray(r.data)))throw Error("Invalid data");
  count+=rows.length;
 }
 return count;
}

