export const REPORT_METRICS={assigned:"Currently Assigned",followups:"Follow-ups",siteVisits:"Site Visits",negotiations:"Negotiations",won:"Won",lost:"Lost",conversion:"Conversion"};
export function createReportIndex(){
 const data=new Map();
 function add(metric,consultant,leadId,detail=""){
  if(!consultant||!leadId)return;
  if(!data.has(metric))data.set(metric,new Map());
  const people=data.get(metric);if(!people.has(consultant))people.set(consultant,new Map());
  const leads=people.get(consultant);if(!leads.has(leadId))leads.set(leadId,[]);
  leads.get(leadId).push(detail);
 }
 function entries(metric,consultant){
  const people=data.get(metric)||new Map(),out=[];
  for(const [person,leads] of people){if(consultant&&person!==consultant)continue;
   for(const [leadId,details] of leads)out.push({consultant:person,leadId,details:[...details]});
  }return out;
 }
 return {add,entries};
}
export function openReportDrilldown({index,metric,consultant="",name="All consultants",leads,period,openLead}){
 document.getElementById("reportDrilldown")?.remove();
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const dialog=make("dialog");dialog.id="reportDrilldown";dialog.className="report-drilldown";
 const title=make("h2",name+" · "+REPORT_METRICS[metric]),intro=make("p","Select a lead to open it in Lead Management.");
 const close=make("button","Close");close.type="button";close.onclick=()=>dialog.close();
 dialog.append(title,intro);
 if(metric==="followups")dialog.append(make("p","Follow-ups are individual saved activities for the selected report period: "+period+"."));
 if(metric==="conversion")dialog.append(make("p","Conversion = credited wins ÷ currently assigned leads × 100."));
 const metrics=metric==="conversion"?["won","assigned"]:[metric];
 const byId=new Map(leads.map(l=>[l.id,l]));
 for(const m of metrics){
  const entries=index.entries(m,consultant),count=entries.reduce((n,e)=>n+e.details.length,0);
  const group=make("section");group.append(make("h3",REPORT_METRICS[m]+" · "+count));
  if(!entries.length)group.append(make("p","No matching leads for this figure."));
  for(const entry of entries){
   const lead=byId.get(entry.leadId),row=make("div");row.className="report-drill-row";
   const text=make("div");text.append(make("strong",lead?.customerName||"Lead "+entry.leadId),
    make("p",[lead?.propertyLocation,lead?.status,entry.details.length>1?entry.details.length+" activities":""].filter(Boolean).join(" · ")));
   if(m==="followups")for(const detail of entry.details.filter(Boolean))text.append(make("small",detail));
   const b=make("button","Open lead");b.type="button";b.disabled=!lead;b.onclick=()=>{dialog.close();openLead(entry.leadId);};
   row.append(text,b);group.append(row);
  }dialog.append(group);
 }
 dialog.append(close);document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
}
