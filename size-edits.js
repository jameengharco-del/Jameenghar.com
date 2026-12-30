import {doc,collection,getDoc,setDoc,onSnapshot,serverTimestamp,runTransaction} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {readDimensions,mountDimensionHelp,dimensionText} from "./property-dimensions.js?v=1";
const describe=p=>p.area+" "+p.areaUnit+" · "+dimensionText(p);
export async function editSize(db,p,uid){
 const ref=doc(db,"propertySizeRequests",p.id);
 const dialog=document.createElement("dialog");
 dialog.style.cssText="width:min(420px,85vw);border:0;border-radius:18px;padding:22px;color:#193948;box-shadow:0 14px 60px #13273355";
 dialog.innerHTML=`<form style="display:grid;gap:12px">
 <h2>Edit property size</h2><strong></strong>
 <label>Area <input name="area" type="number" min="0.000001" max="10000000000" step="any" required></label>
 <label>Area unit <select name="areaUnit"><option>Sq Ft</option><option>Gaj</option><option>Sq Meter</option><option>Bigha</option></select></label>
 <label>Length <input name="plotLength" type="number" step="any" required></label>
 <label>Width <input name="plotWidth" type="number" step="any" required></label>
 <label>Length & width unit <select name="dimensionUnit"><option>ft</option><option>m</option></select></label>
 <button type="button" data-calculate-area>Calculate rectangular area</button>
 <span data-dimension-status></span><output></output>
 <small>Changes go to the owner for review. A new request replaces your pending one.</small>
 <div role="status">Loading…</div><button type="submit" disabled>Submit for approval</button>
 <button type="button" class="outline">Close</button></form>`;
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();
 const f=dialog.querySelector("form"),el=f.elements,msg=f.querySelector("[role=status]"),save=f.querySelector("[type=submit]");
 f.querySelector(".outline").onclick=()=>dialog.close();
 f.querySelector("strong").textContent=p.title+" · "+describe(p);
 dialog.showModal();
 try{
 const pending=(await getDoc(ref)).data(),current=pending||p;
 for(const k of ["area","areaUnit","plotLength","plotWidth","dimensionUnit"])if(current[k]!=null)el[k].value=current[k];
 mountDimensionHelp(f);
 f.oninput=()=>{
 const ft=el.plotLength.value*el.plotWidth.value*(el.dimensionUnit.value==="m"?10.7639104167:1);
 const unit=el.areaUnit.value,n=ft/({"Sq Ft":1,"Sq Meter":10.7639104167,Gaj:9}[unit]);
 f.querySelector("output").textContent=n>0&&Math.abs(n-el.area.value)>0.01?"Check measurements. A rectangle would be "+Number(n.toFixed(2))+" "+unit+".":"";
 };
 f.oninput();msg.textContent=pending?"Pending review. Showing proposed measurements.":"";save.disabled=false;
 f.onsubmit=async e=>{
 e.preventDefault();if(save.disabled)return;
 try{
 const data=Object.fromEntries(new FormData(f)),size={area:Number(data.area),areaUnit:data.areaUnit,...readDimensions(data)};
 if(!size.plotLength||!size.areaUnit)throw Error("Complete all fields.");
 if(describe(size)===describe(p))throw Error("Change the measurements before submitting.");
 save.disabled=true;msg.textContent="Submitting…";
 await setDoc(ref,{...size,uid,requestedAt:serverTimestamp()});
 msg.textContent="Submitted for owner approval.";save.hidden=true;
 }catch(err){save.disabled=false;msg.textContent=err.message;}
 };
 }catch{msg.textContent="Unable to load your request. Check your seller login and try again.";}
}
export function watchEdits(panel,db){
 return onSnapshot(collection(db,"propertySizeRequests"),snap=>{
 panel.innerHTML="<h2>Property edits ("+snap.size+")</h2>";
 if(snap.empty)panel.append("No measurement changes pending.");
 for(const row of snap.docs){
 const card=document.createElement("article"),ref=doc(db,"marketplaceProperties",row.id),d=row.data();
 card.className="oc-card";panel.append(card);
 getDoc(ref).then(s=>{
 const p=s.data();if(!p)throw Error();
 card.innerHTML="<h3></h3><p></p><p></p><button>Approve changes</button> <button>Reject changes</button><div role='status'></div>";
 card.children[0].textContent=p.title+" · "+p.locality+" · "+row.id;
 card.children[1].textContent="Current · "+describe(p);
 card.children[2].textContent="Requested · "+describe(d);
 for(const [i,b] of [...card.querySelectorAll("button")].entries())b.onclick=async()=>{
 b.disabled=true;
 try{await runTransaction(db,async tx=>{
 const latest=(await tx.get(row.ref)).data();
 if(!latest?.requestedAt?.isEqual(d.requestedAt))throw Error("Request has changed. Refresh first.");
 if(i===0){
 const source=(await tx.get(ref)).data();
 const app=(await tx.get(doc(db,"sellerApplications",row.id))).data();
 if(app?.sellerUid!==d.uid||describe(source)!==describe(p)||source.status!==p.status)throw Error("Listing changed. Refresh first.");
 const {area,areaUnit,plotLength,plotWidth,dimensionUnit}=d;
 const fields={plotLength,plotWidth,dimensionUnit,updatedAt:serverTimestamp()};
 if(source.status==="active"){
 const pub=doc(db,"properties","smart_"+row.id);
 if(!(await tx.get(pub)).exists())throw Error("Public listing missing.");
 tx.update(pub,{...fields,area:area+" "+areaUnit,areaGaj:areaUnit==="Gaj"?area:null});
 }
 tx.update(ref,{...fields,area,areaUnit});
 }
 tx.delete(row.ref);
 });}catch(e){b.disabled=false;card.lastElementChild.textContent=e.message;}
 };
 }).catch(()=>card.textContent="Cannot load listing "+row.id);
 }
 },()=>panel.textContent="Unable to load measurement requests.");
}
