function el(tag,text,cls){
 const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;
}
function action(text,fn,cls){
 const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;
}
function dateText(value){
 if(!value)return "";
 const d=typeof value.toDate==="function"?value.toDate():value instanceof Date?value:null;
 return d&&!Number.isNaN(d.getTime())?d.toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"";
}
function money(value){return Number.isFinite(Number(value))&&Number(value)>0?"₹"+Number(value).toLocaleString("en-IN"):"";}
export function ownerRecordView(data={},collectionName=""){
 const d=data, title=collectionName==="marketDemands"?(d.creatorName||"Buyer requirement"):
  (d.title||d.propertyTitle||d.sellerName||d.creatorName||"Record");
 const fields=[];
 const add=(label,value)=>{if(value!==undefined&&value!==null&&String(value).trim()!=="")fields.push([label,String(value)]);};
 if(collectionName==="marketDemands"){
  add("Buyer",d.creatorName);add("Purpose",d.purpose);add("Property type",d.propertyType);
  add("Approximate size",[d.size,d.sizeUnit].filter(x=>x!==undefined&&x!==null&&x!=="").join(" "));
  add("Budget",money(d.budget));add("Nearby locality",d.locationLabel);
  add("Length",d.plotLength?d.plotLength+" "+(d.dimensionUnit||""):"");
  add("Width",d.plotWidth?d.plotWidth+" "+(d.dimensionUnit||""):"");
  add("Verification",d.verification);add("Source",d.source);add("Status",d.status);
 }else{
  add("Name",d.sellerName||d.creatorName);add("Property type",d.propertyType);add("Purpose",d.purpose||d.transactionType);
  add("Locality",d.locationLabel||d.locality||d.city);add("Size",[d.size||d.area,d.sizeUnit||d.areaUnit].filter(Boolean).join(" "));
  add("Price",money(d.askingPrice||d.budget||d.price));add("Status",d.status);add("Production",d.productionStatus);
  add("Workflow",d.autoWorkflowStatus);
  if(d.channels&&typeof d.channels==="object")for(const name of ["facebook","instagram","youtube","linkedin"]){
   if(d.channels[name]?.status)add(name[0].toUpperCase()+name.slice(1),d.channels[name].status);
  }
 }
 const created=dateText(d.createdAt),updated=dateText(d.updatedAt);
 add("Created",created);add("Updated",updated);
 const summary=collectionName==="marketDemands"?
  [d.purpose,d.propertyType,[d.size,d.sizeUnit].filter(Boolean).join(" "),money(d.budget),d.locationLabel].filter(Boolean).join(" · "):
  [d.propertyType,d.purpose||d.transactionType,d.locationLabel||d.locality||d.city,money(d.askingPrice||d.budget||d.price)].filter(Boolean).join(" · ");
 return {title,summary:summary||"Select to see record details",status:d.status||"Saved",created,fields};
}
export function openOwnerRecordBrowser({title,records,collectionName}){
 document.getElementById("ownerRecordBrowser")?.remove();
 const dialog=el("dialog",undefined,"report-drilldown owner-record-browser");dialog.id="ownerRecordBrowser";
 const body=el("div");dialog.append(body);
 function close(){dialog.close();}
 function showList(){
  body.replaceChildren(el("h2",title),el("p",records.length+" matching records"));
  if(!records.length)body.append(el("p","No matching records."));
  for(const record of records){
   const v=ownerRecordView(record.data(),collectionName),row=el("article",undefined,"owner-record-row");
   const name=action(v.title,()=>showDetail(record),"owner-record-name");
   row.append(name,el("p",v.summary),el("span",v.status,"owner-record-status"));
   if(v.created)row.append(el("small",v.created));
   body.append(row);
  }
  body.append(action("Close",close,"oc-action"));
 }
 function showDetail(record){
  const v=ownerRecordView(record.data(),collectionName);
  body.replaceChildren(action("← Back to records",showList,"oc-action"),el("h2",v.title),el("p",v.summary));
  const dl=el("dl",undefined,"owner-record-details");
  for(const [label,value] of v.fields){dl.append(el("dt",label),el("dd",value));}
  dl.append(el("dt","Record reference"),el("dd",record.id));body.append(dl,action("Close",close,"oc-action"));
  body.querySelector("button")?.focus();
 }
 showList();document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
}
