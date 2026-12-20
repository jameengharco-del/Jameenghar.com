import {createDemandMap} from "./demand-map.js?v=exact-1";
import {resolvePublicLocality} from "./locality-search.js";

// Only rounded public coordinates or a public locality centre are used here.
export async function showPropertyAreaMap(container, property) {
 container.textContent="Loading approximate area…";
 let lat=property.approxLat,lng=property.approxLng,localityOnly=false;
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180||
    Math.abs(lat*100-Math.round(lat*100))>1e-6||Math.abs(lng*100-Math.round(lng*100))>1e-6){
  localityOnly=true;
  try{const center=await resolvePublicLocality(property.locality,property.city);lat=center?.lat;lng=center?.lng;}catch{lat=lng=undefined;}
 }
 if(!Number.isFinite(lat)||!Number.isFinite(lng)){
  container.textContent="Approximate map unavailable for this locality.";return ()=>{};
 }
 const canvas=document.createElement("div");container.replaceChildren(canvas);
 const note=document.createElement("p");note.className="demand-note";
 note.textContent=localityOnly?"Locality centre · 2 km area shown for guidance. Exact property pin is private.":"Approximate area · 2 km diameter. Exact property pin is private.";container.append(note);
 const map=createDemandMap(canvas,{readOnly:true,radiusMeters:1000});map.focusArea(lat,lng,14);
 return ()=>map.destroy();
}
