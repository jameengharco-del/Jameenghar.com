// Field-level guidance for the property submission form.
const fields = [
 ["sellerName","Enter your full name (at least 2 characters)."],
 ["listerType","Choose property owner or authorized broker."],
 ["title","Enter a short property title without contact details."],
 ["transactionType","Choose Sale or Rent."],
 ["propertyType","Choose the property type."],
 ["city","Enter the city."],
 ["locality","Enter the locality or nearby area."],
 ["mapPin","Tap the map to place your private property pin."],
 ["askingPrice","Enter a price greater than zero."],
 ["area","Enter the property size, greater than zero."],
 ["areaUnit","Choose the size unit."],
 ["propertyFrontPhoto","Add a clear front-view photo, up to 5 MB."],
 ["propertyInteriorPhoto","Optional interior photo must be JPG, PNG or WebP, up to 5 MB."],
 ["propertyVideo","Add a video up to 60 seconds and 10 MB."],
 ["proofDocument","Optional document must be JPG, PNG or WebP, up to 8 MB."]

];
const fileLimits={propertyFrontPhoto:5,propertyInteriorPhoto:5,propertyVideo:10,proofDocument:8};
export function mountSellerGuidance(form,{onMapFocus=()=>{}}={}) {
 const summary=document.createElement("div");summary.className="seller-error-summary";summary.hidden=true;
 summary.setAttribute("role","alert");form.prepend(summary);
 const controls=new Map(),messages=new Map();let attempted=false;
 for(const [key] of fields){
  const el=form.elements.namedItem(key)||document.getElementById(key);if(!el)continue;
  controls.set(key,el);
  if(!el.id)el.id="seller-field-"+key;
  const label=el.closest(".field")?.querySelector("label")||(el.previousElementSibling?.tagName==="LABEL"?el.previousElementSibling:null);
  if(label)label.htmlFor=el.id;
  const message=document.createElement("p");message.id="seller-error-"+key;message.className="seller-field-error";message.hidden=true;
  const anchor=key==="mapPin"?document.getElementById("sellerLocationStatus"):el;
  anchor.insertAdjacentElement("afterend",message);messages.set(key,message);
 }
 function issues(){
  const out=[];
  for(const [key,help] of fields){
   const el=controls.get(key);if(!el)continue;
   let invalid=!String(el.value||"").trim()||!el.validity.valid;
   if(key==="sellerName")invalid ||= el.value.trim().length<2;
   if(["title","city","locality"].includes(key))invalid ||= /@|https?:\/\/|[0-9]{10}/i.test(el.value);
   if(["askingPrice","area"].includes(key))invalid ||= !Number.isFinite(Number(el.value))||Number(el.value)<=0;
   if(fileLimits[key]){
    const file=el.files?.[0];invalid=(!file&&key!=="proofDocument"&&key!=="propertyInteriorPhoto")||!!file&&file.size>fileLimits[key]*1024*1024;
    if(file&&file.type)invalid ||= !(key==="propertyVideo"?["video/mp4","video/webm","video/quicktime"]:["image/jpeg","image/png","image/webp"]).includes(file.type);
   }
   if(invalid)out.push([key,help]);
  }
  return out;
 }
 function paint(rows){
  const active=new Map(rows);
  for(const [key,el] of controls){
   const msg=messages.get(key),text=active.get(key);
   msg.textContent=text||"";msg.hidden=!text;
   if(text){el.setAttribute("aria-invalid","true");el.setAttribute("aria-describedby",msg.id);}
   else{el.removeAttribute("aria-invalid");el.removeAttribute("aria-describedby");}
  }
  summary.replaceChildren();summary.hidden=!rows.length;
  if(rows.length){
   const title=document.createElement("strong");title.textContent="Please check these details";summary.append(title);
   const list=document.createElement("ul");
   for(const [key,help] of rows){
    const item=document.createElement("li"),link=document.createElement("button");link.type="button";link.textContent=help;
    link.onclick=()=>focus(key);item.append(link);list.append(item);
   }
   summary.append(list);
  }
 }
 function focus(key){
  if(key==="mapPin")onMapFocus();
  const el=key==="mapPin"?document.getElementById("sellerLocationMap"):controls.get(key);
  if(!el)return;el.scrollIntoView({block:"center"});(el.querySelector(".demand-map")||el).focus();
 }
 function validate(){
  attempted=true;const rows=issues();paint(rows);
  if(rows.length){focus(rows[0][0]);return false;}return true;
 }
 function showIssue(key,text){attempted=true;paint([...issues().filter(([k])=>k!==key),[key,text]]);focus(key);}
 form.addEventListener("input",()=>{if(attempted)paint(issues());});
 form.addEventListener("change",()=>{if(attempted)paint(issues());});
 form.addEventListener("reset",()=>{attempted=false;paint([]);});
 return {validate,showIssue};
}

