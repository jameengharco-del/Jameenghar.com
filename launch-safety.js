export function isDemoListing(p={}){
 return p.demoTestOnly===true||p.isDemo===true||/^\s*DEMO\s+ONLY(?:\s|[—:–-]|$)/i.test(String(p.title||""));
}
export function isPublicListing(p={}){
 return p.isPublished===true&&p.verified===true&&!isDemoListing(p);
}
const norm=v=>String(v||"").toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu," ");
export function similarListings(candidate,records){
 const c=candidate||{},title=norm(c.title),locality=norm(c.locality),city=norm(c.city);
 return records.filter(({id,data:p})=>{
  if(id===c.id||isDemoListing(p)||p.status==="rejected")return false;
  if(!locality||!city||norm(p.locality)!==locality||norm(p.city)!==city)return false;
  if(norm(p.propertyType)!==norm(c.propertyType)||norm(p.transactionType)!==norm(c.transactionType))return false;
  if(title&&norm(p.title)===title)return true;
  const a=Number(c.area),b=Number(p.area),x=Number(c.askingPrice),y=Number(p.askingPrice);
  return norm(c.areaUnit)===norm(p.areaUnit)&&a>0&&b>0&&Math.abs(a-b)/Math.max(a,b)<=0.05
   &&x>0&&y>0&&Math.abs(x-y)/Math.max(x,y)<=0.1;
 });
}
