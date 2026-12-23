export function toggleCompare(ids,id,max=3){
  const clean=[...new Set(ids.filter(x=>typeof x==="string"))].slice(0,max);
  if(typeof id!=="string"||!id)return {ids:clean,full:false};
  if(clean.includes(id))return {ids:clean.filter(x=>x!==id),full:false};
  if(clean.length>=max)return {ids:clean,full:true};
  return {ids:[...clean,id],full:false};
}
export function recordRecent(ids,id,max=20){
  if(typeof id!=="string"||!id)return ids.slice(0,max);
  return [id,...ids.filter(x=>typeof x==="string"&&x!==id)].slice(0,max);
}
export function filterProperties(properties,search="",status="all"){
  const q=String(search).trim().toLowerCase();
  return properties.filter(p=>(status==="all"||(status==="pending"?!["active","rejected"].includes(p.status):p.status===status))&&
    (!q||[p.title,p.locality,p.city,p.propertyType].join(" ").toLowerCase().includes(q)));
}
