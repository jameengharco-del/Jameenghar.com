import {ACTIVITY_LABELS} from "./owner-activity-types.js";
export const SOURCES=[
 ["ownerActivity","createdAt","Action signal"],["marketDemands","createdAt","Requirement"],
 ["marketplaceProperties","updatedAt","Listing status"],["sellerListingDrafts","updatedAt","Draft snapshot"],
 ["sellerIdentity","updatedAt","Seller profile"],["marketConversations","createdAt","Conversation metadata"],
 ["socialPublishing","updatedAt","Publishing status"],["sellerBuyerEvents","createdAt","Seller buying activity"]
];
export const CATEGORY=["Dashboard activity","Requirements","Listings","Drafts","Accounts","Conversations","Publishing"];
export const millis=t=>t?.toMillis?.()||0;
export function formatTime(t){const ms=millis(t);return ms?new Date(ms).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST":"Time unavailable";}
export function safeText(v){return String(v||"").replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|\+?\d(?:[ \t().-]*\d){6,}/g,"[hidden]").slice(0,180);}
export function dayStart(date){return /^\d{4}-\d{2}-\d{2}$/.test(date||"")?Date.parse(date+"T00:00:00+05:30"):null;}
export function todayIST(now=Date.now()){return new Date(now+330*60000).toISOString().slice(0,10);}
export function normalizeActivity(source,id,d){
 const meta=SOURCES.find(s=>s[0]===source);if(!meta)return null;
 const base={key:source+"/"+id,id,source,sourceLabel:meta[2],time:d[meta[1]]||d.createdAt,side:"seller",
  actor:d.actorUid||d.creatorUid||d.createdBy||"",name:d.creatorName||d.sellerName||d.displayName||"",target:"",category:"",detail:"",status:""};
 switch(source){
  case "ownerActivity":return {...base,side:d.side,title:ACTIVITY_LABELS[d.action]||"Dashboard activity",target:d.targetId||"",category:"Dashboard activity",detail:d.action==="open_section"?d.targetId:"Client action signal",status:"Recorded"};
  case "marketDemands":return {...base,side:d.source==="crm"?"crm":"buyer",title:"Requirement created",target:id,category:"Requirements",detail:[d.purpose,d.propertyType,d.locationLabel].filter(Boolean).join(" · "),status:d.status||""};
  case "marketplaceProperties":return {...base,title:"Property listing",target:id,category:"Listings",detail:d.title||"",status:d.status||"submitted",privateId:d.proofDocumentId||""};
  case "sellerListingDrafts":return {...base,actor:id,title:"Unpublished listing draft",target:id,category:"Drafts",detail:[d.title,d.locality].filter(Boolean).join(" · "),status:"draft"};
  case "sellerIdentity":return {...base,actor:id,title:"Seller profile updated",target:id,category:"Accounts",detail:d.role==="broker"?"Property broker":"Property owner",status:d.alertsEnabled?"Alerts on":"Alerts off"};
  case "marketConversations":return {...base,actor:d.sellerUid,title:"Conversation opened",target:id,category:"Conversations",detail:"Requirement · "+(d.demandId||""),status:"Metadata"};
  case "socialPublishing":return {...base,title:"Social delivery",target:d.marketplacePropertyId||id,category:"Publishing",detail:d.propertyTitle||"",status:d.status||d.productionStatus||"pending",propertyId:d.marketplacePropertyId||""};
  case "sellerBuyerEvents":return {...base,actor:d.sellerUid,side:"seller",title:"Seller buying requirement",target:d.demandId||id,category:"Requirements",detail:"Seller also submitted a buyer requirement",status:"Created"};
 }
}
export function filterActivity(rows,{side="all",category="all",status="all",from="",to="",search="",actor=""}={},names=new Map()){
 const low=dayStart(from),high=dayStart(to),q=search.trim().toLowerCase();
 return rows.filter(r=>(side==="all"||r.side===side)&&(category==="all"||r.category===category)
  &&(status==="all"||r.status.toLowerCase()===status.toLowerCase())&&(!actor||r.actor===actor)
  &&(low===null||millis(r.time)>=low)&&(high===null||millis(r.time)<high+86400000)
  &&(!q||[r.name,names.get(r.actor),r.actor,r.title,r.detail,r.target,r.status,r.category].join(" ").toLowerCase().includes(q)));
}
export function csvForActivity(rows,names=new Map()){
 const cell=v=>{let s=String(v||"").replace(/[\r\n]+/g," ");if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return [["Recorded at","Account type","Account","Activity","Category","Status","Reference","Source"],
  ...rows.map(r=>[formatTime(r.time),r.side,safeText(r.name||names.get(r.actor)||"Account unavailable"),safeText(r.title),r.category,r.status,r.target,r.sourceLabel])]
  .map(row=>row.map(cell).join(",")).join("\r\n");
}
