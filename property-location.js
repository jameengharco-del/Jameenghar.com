// Public coordinates are quantized to a roughly 1 km grid. Exact pins stay private.
export function publicAreaFromExact(point) {
 if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng)||
    Math.abs(point.lat)>85||Math.abs(point.lng)>180)return {};
 return {approxLat:Math.round(point.lat*100)/100,approxLng:Math.round(point.lng*100)/100};
}

// Accept full Google Maps links that contain a selected coordinate.
export function parseGoogleMapsPin(value) {
 try{
  const url=new URL(value);
  if(url.protocol!=="https:"||!["google.com","www.google.com","maps.google.com","google.co.in","www.google.co.in","maps.google.co.in"].includes(url.hostname))return null;
  if(!url.pathname.startsWith("/maps")&&url.hostname!=="maps.google.com"&&url.hostname!=="maps.google.co.in")return null;
  const decoded=decodeURIComponent(url.href);
  let match=decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if(!match)for(const key of ["q","query","ll"]){
   const candidate=url.searchParams.get(key);
   match=candidate?.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
   if(match)break;
  }
  if(!match)match=decoded.match(/\/place\/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)(?:\/|$)/);
  if(!match)return null;
  const lat=Number(match[1]),lng=Number(match[2]);
  return Math.abs(lat)<=85&&Math.abs(lng)<=180?{lat,lng}:null;
 }catch{return null;}
}
