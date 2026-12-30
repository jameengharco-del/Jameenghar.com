import {doc,collection,getDoc,addDoc,onSnapshot,serverTimestamp,runTransaction} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {verifyMedia} from "./file-check.js";
function duration(file){
 return new Promise((resolve,reject)=>{
  const v=document.createElement("video"),url=URL.createObjectURL(file);
  v.preload="metadata";
  v.onloadedmetadata=v.onerror=()=>{
   URL.revokeObjectURL(url);
   if(!(v.duration>0&&v.duration<=60))reject(Error("Choose a readable video up to 60 seconds."));
   else resolve(Math.ceil(v.duration*10)/10);
  };
  v.src=url;
 });
}
export function addMedia(db,p,user,api){
 const box=document.createElement("dialog");
 box.style.cssText="width:min(430px,84vw);border:0;border-radius:18px;padding:22px;color:#193948;box-shadow:0 14px 60px #13273355";
 box.innerHTML=`<form style="display:grid;gap:14px">
 <h2>Add photos or videos</h2><strong></strong>
 <label>Exterior photos<input type="file" name="front" multiple accept="image/jpeg,image/png,image/webp"></label>
 <label>Interior photos<input type="file" name="interior" multiple accept="image/jpeg,image/png,image/webp"></label>
 <label>Videos<input type="file" name="video" multiple accept="video/mp4,video/webm,video/quicktime"></label>
 <small>Photos up to 5 MB each. Videos up to 60 seconds and 10 MB each. Avoid contact details and private documents. Existing media will stay in place.</small>
 <div role="status"></div><button type="submit">Submit for approval</button><button type="button" class="outline">Close</button></form>`;
 document.body.append(box);
 const form=box.querySelector("form"),status=form.querySelector("[role=status]"),submit=form.querySelector("[type=submit]"),close=form.querySelector(".outline");
 form.querySelector("strong").textContent=p.title;
 const completed=new Set();
 close.onclick=()=>box.close();box.onclose=()=>box.remove();
 box.oncancel=e=>{if(close.disabled)e.preventDefault()};
 box.showModal();
 form.onsubmit=async e=>{
  e.preventDefault();if(submit.disabled)return;
  const files=["front","interior","video"].flatMap(kind=>Array.from(form.elements[kind].files,file=>({kind,file}))).filter(x=>!completed.has(x.file));
  if(!files.length){status.textContent="Select a new photo or video first.";return;}
  const controls=[...form.querySelectorAll("input,button")];
  controls.forEach(c=>c.disabled=true);
  let sent=0;
  const report=s=>status.textContent=sent+" of "+files.length+" submitted. "+s;
  try{
   report("Checking files…");
   for(const item of files){
    const video=item.kind==="video",file=item.file;
    if(file.size>(video?10:5)*1048576)throw Error("File too large. Check the limits above.");
    if(api.findContactLeak(file.name))throw Error("Remove contact details from file names.");
    await verifyMedia(file,video);
    item.seconds=video?await duration(file):0;
   }
   report("Checking for private contact details. Keep this window open.");
   await api.screenPropertyMedia(files.filter(x=>x.kind!=="video").map(x=>x.file),files.filter(x=>x.kind==="video").map(x=>x.file));
   for(const {file,kind,seconds} of files){
    const video=kind==="video",body=video?file:await api.compressPhoto(file);
    if(body.size>(video?10:5)*1048576)throw Error("Processed file too large.");
    report("Waiting for a free upload slot. Keep this window open.");
    await api.getPermit(user);
    report("Uploading…");
    const result=await api.upload("/seller-media",body,"/smart-matching/properties/"+(video?"videos":"photos"));
    if(!result.url||!result.url.startsWith("https://ik.imagekit.io/"))throw Error("Upload failed.");
    await addDoc(collection(db,"propertyMediaRequests"),{uid:user.uid,propertyId:p.id,kind,seconds,bytes:body.size,url:result.url,requestedAt:serverTimestamp()});
    completed.add(file);sent++;
   }
   report("Waiting for owner review.");form.reset();
  }catch(err){report(err.message);}
  finally{controls.forEach(c=>c.disabled=false);}
 };
}
function additions(p,d){
 if(d.kind==="video"){
  if(!p.videoUrl)return {videoUrl:d.url,videoDurationSeconds:d.seconds};
  return {extraVideoUrls:[...new Set([...(p.extraVideoUrls||[]),d.url])].filter(u=>u!==p.videoUrl)};
 }
 const photoUrls=[...(p.photoUrls||[])],photoTypes=photoUrls.map((_,i)=>p.photoTypes?.[i]||"front");
 if(!photoUrls.includes(d.url)){photoUrls.push(d.url);photoTypes.push(d.kind);}
 return {photoUrls,photoTypes};
}
export function watchMedia(panel,db){
 return onSnapshot(collection(db,"propertyMediaRequests"),snap=>{
  panel.innerHTML="<h2>Photo & video requests ("+snap.size+")</h2>";
  if(snap.empty)panel.append("No media pending.");
  for(const row of snap.docs){
   const d=row.data(),source=doc(db,"marketplaceProperties",d.propertyId);
   const card=document.createElement("article");card.className="oc-card";
   card.innerHTML="<h3></h3><p></p><div></div><button disabled>Approve addition</button> <button>Reject addition</button><div role='status'></div>";
   panel.append(card);
   const media=document.createElement(d.kind==="video"?"video":"img");
   media.controls=true;media.preload="metadata";media.style.cssText="width:100%;max-width:480px;max-height:350px;object-fit:contain";
   media.src=d.url;card.children[2].append(media);
   const buttons=card.querySelectorAll("button");
   card.children[1].textContent=d.kind+" · "+d.propertyId+" · Check for private details before approving.";
   getDoc(source).then(s=>{
    const p=s.data();card.children[0].textContent=p.title+" · "+p.locality;
    buttons[0].disabled=false;
   }).catch(()=>card.children[0].textContent="Listing unavailable");
   buttons.forEach((b,i)=>b.onclick=async()=>{
    b.disabled=true;
    try{await runTransaction(db,async tx=>{
     const request=(await tx.get(row.ref)).data();
     if(!request?.requestedAt?.isEqual(d.requestedAt))throw Error("Request changed. Refresh first.");
     if(i===0){
      const p=(await tx.get(source)).data();
      const app=(await tx.get(doc(db,"sellerApplications",d.propertyId))).data();
      if(!p||app?.sellerUid!==d.uid)throw Error("Check seller ownership.");
      const changes=additions(p,d);
      if(p.status==="active"){
       const pub=doc(db,"properties","smart_"+d.propertyId),live=(await tx.get(pub)).data();
       if(!live||live.sourceMarketplacePropertyId!==d.propertyId)throw Error("Check published listing.");
       tx.update(pub,{...additions(live,d),updatedAt:serverTimestamp()});
      }
      if(changes.photoUrls)changes.photoCount=changes.photoUrls.length;
      if(changes.videoUrl)changes.videoFileSize=d.bytes;
      tx.update(source,{...changes,updatedAt:serverTimestamp()});
     }
     tx.delete(row.ref);
    });}catch(err){b.disabled=false;card.lastElementChild.textContent=err.message;}
   });
  }
 },()=>panel.textContent="Could not load media requests.");
}
