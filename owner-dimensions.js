import {doc,getDoc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {readDimensions,dimensionText} from "./property-dimensions.js?v=1";
export function mountCorrection(panel,db){
 panel.innerHTML=`<details class="oc-card"><summary>Correct published dimensions</summary>
 <label>Listing link or ID <input type="text" placeholder="Paste public listing link"></label>
 <button type="button">Load listing</button><p role="status"></p>
 <form hidden><label>Length (ft) <input name="plotLength" type="number" required step="any"></label>
 <label>Width (ft) <input name="plotWidth" type="number" required step="any"></label>
 <label>Road width (ft) <input name="road" type="number" min="0.1" max="5000" step="any"></label><label><input type="checkbox" name="corner"> Mark as corner plot and show road width in title</label><button type="submit">Update published dimensions</button></form></details>`;
 const field=panel.querySelector("input"),load=panel.querySelector("button"),msg=panel.querySelector("p"),form=panel.querySelector("form");
 field.oninput=()=>{form.hidden=true;msg.textContent=""};
 const show=p=>[p.title,p.locality,p.area,dimensionText(p)].join(" · ");
 load.onclick=async()=>{
  form.hidden=true;load.disabled=field.disabled=true;
  try{
   const raw=field.value.trim(),id=(raw.startsWith("https://")?new URL(raw).searchParams.get("property"):raw)?.replace(/^smart_/,"");
   if(!/^[A-Za-z0-9_-]{1,120}$/.test(id))throw Error("Check the property link.");
   const pub=doc(db,"properties","smart_"+id),src=doc(db,"marketplaceProperties",id),p=(await getDoc(pub)).data();
   if(!p?.isPublished||p.sourceMarketplacePropertyId!==id||p.dimensionUnit!=="ft"||!p.area.endsWith(" Sq Ft"))throw Error("Requires a published listing in square feet with existing dimensions.");
   msg.textContent=show(p);form.hidden=false;
   form.elements.plotLength.value=p.plotLength;form.elements.plotWidth.value=p.plotWidth;
   form.elements.road.value=parseFloat(p.roadWidth)||"";
   form.elements.corner.checked=p.cornerPlot===true;
   form.onsubmit=async e=>{
    e.preventDefault();form.querySelector("button").disabled=load.disabled=field.disabled=true;
    try{
     const dims=readDimensions({...Object.fromEntries(new FormData(form)),dimensionUnit:"ft"});
     if(Math.abs(dims.plotLength*dims.plotWidth-Number(p.area.split(" ")[0]))>0.005)throw Error("Dimensions must match the listed rectangular area.");
     await runTransaction(db,async tx=>{
      const live=(await tx.get(pub)).data(),s=(await tx.get(src)).data(),pending=await tx.get(doc(db,"propertySizeRequests",id));
      if(pending.exists())throw Error("Review the pending seller measurements first.");
      if(!live?.isPublished||live.sourceMarketplacePropertyId!==id||show(live)!==show(p)||s?.status!=="active"||s.area+" "+s.areaUnit!==p.area||dimensionText(s)!==dimensionText(p))throw Error("Records changed or differ. Reload and verify.");
      const patch={...dims,updatedAt:serverTimestamp()};
      if(form.elements.corner.checked){
       const road=Number(form.elements.road.value);
       if(!road||live.roadWidth!==p.roadWidth||s.title!==p.title||s.roadWidth!==p.roadWidth)throw Error("Verify road width and title first.");
       patch.roadWidth=road+" ft";patch.cornerPlot=true;
       patch.title=p.title.replace(/ · Corner plot · [0-9.]+ ft road$/,"")+" · Corner plot · "+road+" ft road";
      }
      tx.update(src,patch);tx.update(pub,patch);
     });
     form.hidden=true;msg.textContent="Updated · "+show((await getDoc(pub)).data());
    }catch(err){msg.textContent=err.message}finally{form.querySelector("button").disabled=load.disabled=field.disabled=false}
   };
  }catch(err){msg.textContent=err.message}finally{load.disabled=field.disabled=false}
 };
}
