import {listingTypes,saveDraft} from "./listing-handoff.js";
export function openListingWizard(container,notify){
  container.replaceChildren();
  const form=document.createElement("form");form.className="jgh-wizard";
  const fields=[
    ["title","Listing title","text"],["transactionType","For","select",[["sale","Sale"],["rent","Rent"]]],
    ["propertyType","Property type","select",listingTypes.map(x=>[x,x])],["city","City","text"],["locality","Locality / area","text"],
    ["askingPrice","Price or monthly rent (₹)","number"],["area","Area","number"],["areaUnit","Area unit","select",["Gaj","Sq Ft","Sq Meter","Bigha"].map(x=>[x,x])]
  ];
  const intro=document.createElement("p");intro.textContent="Prepare basic listing details. Upload photos, video and private proof only in the secure seller form.";
  form.append(intro);
  for(const [key,label,type,options] of fields){
    const l=document.createElement("label");l.textContent=label;
    const el=document.createElement(type==="select"?"select":"input");el.name=key;el.required=true;
    if(type==="select"){const blank=document.createElement("option");blank.value="";blank.textContent="Select";el.append(blank);
      for(const [v,t] of options){const o=document.createElement("option");o.value=v;o.textContent=t;el.append(o);}}
    else{el.type=type;if(type==="number"){el.min="0.01";el.step="any";el.max="1000000000000";}else el.maxLength=120;}
    l.append(el);form.append(l);
  }
  const submit=document.createElement("button");submit.type="submit";submit.textContent="Continue to secure listing form";form.append(submit);
  const status=document.createElement("p");status.setAttribute("role","status");form.append(status);
  form.onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(form));
    if(!saveDraft(data)){status.textContent="Details could not be saved in this browser. Please use the seller form directly.";return;}
    notify();location.assign("/seller-dashboard.html?view=post");
  };
  container.append(form);
}
