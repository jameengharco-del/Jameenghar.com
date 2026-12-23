const KEY="jgh-assistant-listing-v1";
const TTL=30*60*1000;
export const listingTypes=["Plot","Independent House","Flat / Apartment","Villa","Commercial","Agricultural Land","Other"];
export function cleanDraft(input){
  const str=(v,n)=>String(v||"").trim().slice(0,n);
  const d={title:str(input.title,120),transactionType:input.transactionType,propertyType:input.propertyType,
    city:str(input.city,80),locality:str(input.locality,120),askingPrice:str(input.askingPrice,15),area:str(input.area,15),areaUnit:input.areaUnit};
  if(!d.title||!d.city||!d.locality||!["sale","rent"].includes(d.transactionType)||!listingTypes.includes(d.propertyType)||
    !["Gaj","Sq Ft","Sq Meter","Bigha"].includes(d.areaUnit)||![d.askingPrice,d.area].every(v=>/^\d+(\.\d+)?$/.test(v)&&Number(v)>0&&Number(v)<=1e12))return null;
  return d;
}
export function saveDraft(input,storage=sessionStorage,now=Date.now()){
  const data=cleanDraft(input);if(!data)return false;
  try{storage.setItem(KEY,JSON.stringify({data,created:now}));return true;}catch{return false;}
}
export function readDraft(storage=sessionStorage,now=Date.now()){
  try{const item=JSON.parse(storage.getItem(KEY)||"null");if(!item)return null;
    if(!Number.isFinite(item.created)||now<item.created||now-item.created>TTL){storage.removeItem(KEY);return null;}
    return cleanDraft(item.data);
  }catch{return null;}
}
export function clearDraft(storage=sessionStorage){try{storage.removeItem(KEY);}catch{}}
export function offerListingHandoff(form){
  const data=readDraft();if(!data||form.querySelector(".jgh-handoff"))return;
  const box=document.createElement("div");box.className="jgh-handoff";
  box.style.cssText="border:1px solid #d78025;background:#fff1df;color:#573410;padding:12px;border-radius:12px;margin:12px 0;grid-column:1/-1";
  const msg=document.createElement("p");msg.textContent="Listing details prepared in Help are available. Apply them to empty or unchanged input fields, then review every field. Existing selections are kept.";
  const apply=document.createElement("button");apply.type="button";apply.textContent="Apply prepared details";
  const discard=document.createElement("button");discard.type="button";discard.textContent="Discard";discard.style.marginLeft="8px";
  apply.onclick=()=>{for(const [k,v] of Object.entries(data)){const el=form.elements[k];if(el&&(!el.value||(el.tagName==="INPUT"&&el.value===el.defaultValue))){el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));}}clearDraft();box.remove();};
  discard.onclick=()=>{clearDraft();box.remove();};
  box.append(msg,apply,discard);form.prepend(box);
}
