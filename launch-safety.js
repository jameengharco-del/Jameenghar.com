export function isDemoListing(p={}){
 return p.demoTestOnly===true||p.isDemo===true||/^\s*(?:DEMO\s+ONLY|TEST\s+PROPERTY)(?:\s|[—:–-]|$)/i.test(String(p.title||""));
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
export function priceReviewHint(candidate,records){
 const c=candidate||{},price=Number(c.askingPrice),area=Number(c.area);
 if(!Number.isFinite(price)||!Number.isFinite(area)||price<=0||area<=0)return null;
 const unit=norm(c.areaUnit),locality=norm(c.locality),city=norm(c.city);
 if(!unit||!locality||!city)return null;
 const ratios=records.filter(({id,data:p})=>id!==c.id&&!isDemoListing(p)&&p.status==="active"
  &&norm(p.city)===city&&norm(p.locality)===locality&&norm(p.propertyType)===norm(c.propertyType)
  &&norm(p.transactionType)===norm(c.transactionType)&&norm(p.areaUnit)===unit
  &&Number(p.area)>0&&Math.abs(Number(p.area)-area)/area<=0.2&&Number(p.askingPrice)>0)
  .map(({data:p})=>Number(p.askingPrice)/Number(p.area)).sort((a,b)=>a-b);
 if(ratios.length<3)return null;
 const middle=Math.floor(ratios.length/2),median=ratios.length%2?ratios[middle]:(ratios[middle-1]+ratios[middle])/2;
 const ratio=(price/area)/median;
 return ratio<0.5||ratio>2?{direction:ratio<0.5?"below":"above",comparables:ratios.length}:null;
}
