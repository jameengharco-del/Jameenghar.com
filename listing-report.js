export function mountListingReports(container,getListings){
 import('./property-ai.js').then(m=>m.mount(document.getElementById('filterChips'),getListings)).catch(()=>{});
 const dialog=document.createElement("dialog");dialog.className="listing-report-dialog";
 const form=document.createElement("form"),heading=document.createElement("h2"),intro=document.createElement("p"),
  label=document.createElement("label"),reason=document.createElement("select"),noteLabel=document.createElement("label"),
  note=document.createElement("textarea"),actions=document.createElement("div"),send=document.createElement("button"),cancel=document.createElement("button");
 heading.textContent="Report a listing";intro.textContent="Choose a reason. Your email app will open so you can send the report to JameenGhar support.";
 label.textContent="Reason";for(const value of ["Incorrect property details","Possible duplicate or fake listing","Privacy or contact information","Other concern"]){
  const o=document.createElement("option");o.textContent=value;reason.append(o);
 }label.append(reason);noteLabel.textContent="Additional details (optional)";note.maxLength=500;note.rows=3;note.placeholder="Avoid including private documents or contact details.";noteLabel.append(note);
 send.type="submit";send.textContent="Open email report";cancel.type="button";cancel.textContent="Cancel";cancel.onclick=()=>dialog.close();
 actions.append(send,cancel);form.append(heading,intro,label,noteLabel,actions);dialog.append(form);document.body.append(dialog);
 let selected=null;
 container.addEventListener("click",e=>{const b=e.target.closest("[data-report-listing]");if(!b)return;
  selected=getListings().find(p=>p.id===b.dataset.reportListing);if(!selected)return;
  form.reset();intro.textContent="Reporting: "+selected.title+". Your email app will open for you to send the report to JameenGhar support.";dialog.showModal();
 });
 form.onsubmit=e=>{e.preventDefault();if(!selected)return;
  const body=["Listing: "+selected.title,"Reference: "+selected.id,"Link: "+location.origin+"/?property="+encodeURIComponent(selected.id),"Reason: "+reason.value,"Details: "+note.value.trim()].join("\n");
  const a=document.createElement("a");a.href="mailto:support@jameenghar.com?subject="+encodeURIComponent("Property listing report")+"&body="+encodeURIComponent(body);a.click();dialog.close();
 };
 return ()=>dialog.remove();
}
export function publicMediaUrl(value){
 try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="ik.imagekit.io"?u.href:"";}catch{return "";}
}
export function mountListingDetails(container,getListings){
 let dispose
 const dialog=document.createElement("dialog");dialog.className="listing-report-dialog";document.body.append(dialog);
 dialog.addEventListener("close",()=>{dispose?.();dispose=null})
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 container.addEventListener("click",e=>{
  const b=e.target.closest("[data-listing-detail]");if(!b)return;
  const p=getListings().find(x=>x.id===b.dataset.listingDetail);if(!p)return;
  dialog.replaceChildren(el("h2",p.title),el("p",p.location),el("p",p.purpose+" · "+p.kind+" · ₹"+Number(p.price).toLocaleString("en-IN")),el("p",p.area));
  if(p.id==="smart_vJZ3zmYeZTU1uXV3kufY" && Number(p.price)===3500000 && p.dimensions==="25 × 10 ft"){
   const film=el("video");film.src="/vatika/buyer45.mp4";film.controls=true;film.playsInline=true;film.preload="metadata";film.className="listing-detail-media";film.style.maxHeight="65vh";dialog.append(film);
  }
  if(p.description){
   const text=el("p",p.description);text.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere";
   dialog.append(el("h3","Property highlights"),text);
  }
  if(p.dimensions)dialog.append(el("p","Dimensions · "+p.dimensions));
  const front=publicMediaUrl(p.photoUrls?.[p.photoTypes?.length?p.photoTypes.indexOf("front"):0])
  const aura=String(p.title).startsWith("The Aura | 1, 2 & 3 BHK | 550–1698 sq ft | From ₹30.23 lakh + charges") && /Jagatpura Extension, Bilwa Kallan/i.test(p.location) && /Jaipur/i.test(p.location)
  if(aura){
   const frame=el("iframe");frame.src="./aura-model.html";frame.title="The Aura · Interactive 3D estimate";frame.style.cssText="width:100%;height:590px;border:none;border-radius:16px";dialog.append(frame)
  }
  if(!aura&&front&&!/plot|land/i.test(p.kind)){
   const open=el("button","Explore 3D estimate");open.type="button";dialog.append(open)
   open.onclick=async()=>{
    try{
     const {building}=await import("./building-view.js")
     if(!open.isConnected||!dialog.open)return
     const panel=el("div"),[l,w]=String(p.dimensions||"").split(" × ").map(parseFloat)
     open.replaceWith(panel)
     dispose=building(panel,{front,inside:publicMediaUrl(p.photoUrls?.[p.photoTypes?.length?p.photoTypes.indexOf("interior"):1]),title:String(p.title),ratio:l/w||1})
    }catch{open.textContent="3D unavailable"}
   }
  }
  for(const raw of p.photoUrls||[]){const url=publicMediaUrl(raw);if(!url)continue;const img=el("img");img.decoding="async";img.width=640;img.height=400;img.onerror=()=>img.remove();img.src=url;img.alt="Property photo";img.loading="lazy";img.className="listing-detail-media";dialog.append(img);}
  for(const raw of [p.videoUrl,...(p.extraVideoUrls||[])]){const videoUrl=publicMediaUrl(raw);if(!videoUrl)continue;const v=el("video");v.src=videoUrl;v.controls=true;v.preload="metadata";v.className="listing-detail-media";dialog.append(v);}
  dialog.append(el("p","Location shown is approximate."));const close=el("button","Close");close.type="button";close.onclick=()=>dialog.close();dialog.append(close);dialog.showModal();
 });
 return ()=>dialog.remove();
}
export function decorateListingCards(container,cards){
 [...container.querySelectorAll(".property")].forEach((card,i)=>{
  const url=publicMediaUrl(cards[i]?.photoUrls?.[0]),visual=card.querySelector(".prop-visual");if(!url||!visual)return;
  const img=document.createElement("img");img.width=640;img.height=400;img.decoding="async";img.onerror=()=>{img.remove();visual.classList.remove("has-listing-photo")};img.alt="Property photo";img.loading="lazy";visual.classList.add("has-listing-photo");img.src=url;visual.prepend(img);
 });
}
