import {collection,doc,getDoc,getDocs,query,where,orderBy,limit,startAfter,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {countButton} from "./count-navigation.js?v=1";
import {SOURCES,CATEGORY,millis,formatTime,safeText,todayIST,normalizeActivity,filterActivity,csvForActivity} from "./owner-activity-data.js?v=2";

const PAGE=25,DISPLAY=50;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function btn(text,fn,cls="oa-button"){const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;}
function select(options,label){const s=el("select");s.setAttribute("aria-label",label);for(const [v,t] of options){const o=el("option",t);o.value=v;s.append(o);}return s;}
function style(){if(document.querySelector("link[data-owner-activity-style]"))return;const c=el("link");c.rel="stylesheet";c.href="./owner-activity.css?v=2";c.dataset.ownerActivityStyle="1";document.head.append(c);}
export function watchOwnerActivity(db,onChange){
 let last=0;try{last=Number(localStorage.getItem("jgh-owner-activity-seen")||0);}catch{}
 const stop=onSnapshot(query(collection(db,"ownerActivity"),orderBy("createdAt","desc"),limit(1)),snap=>{
  onChange(!!snap.docs[0]&&millis(snap.docs[0].data().createdAt)>last);
 },()=>onChange(false));
 return {stop,seen(){last=Date.now();try{localStorage.setItem("jgh-owner-activity-seen",String(last));}catch{}onChange(false);}};
}
export function mountOwnerActivity(root,db){
 style();let alive=true,generation=0,stops=[],live=new Map(),older=new Map(),cursors=new Map(),more=new Map(),errors=new Set(),names=new Map(),privateCache=new Map(),resolving=new Set(),nameQueue=[],workers=0,display=DISPLAY,actorFilter="",quickScope="all",timer,dialog;
 root.replaceChildren();root.classList.add("owner-activity");
 const heading=el("div",undefined,"oa-heading"),headingText=el("div"),title=el("h2","Buyer & Seller Activity"),intro=el("p","Recorded actions and current business records. Private message text, contact details and exact pins are excluded.");
 headingText.append(title,intro);heading.append(headingText);
 const stats=el("div",undefined,"oa-stats"),controls=el("div",undefined,"oa-controls"),search=el("input"),side=select([["all","All accounts"],["buyer","Buyers"],["seller","Sellers"],["crm","CRM"]],"Account type"),
  category=select([["all","All activity"],...CATEGORY.map(x=>[x,x])],"Activity category"),statusFilter=select([["all","All statuses"]],"Status"),
  period=select([["all","All dates"],["today","Today"],["7","Last 7 days"],["30","Last 30 days"],["custom","Custom dates"]],"Date range"),
  from=el("input"),to=el("input"),dates=el("div",undefined,"oa-dates"),status=el("p"),account=el("div",undefined,"oa-account"),list=el("div",undefined,"oa-list"),footer=el("div",undefined,"oa-footer");
 search.type="search";search.placeholder="Search loaded activity";search.setAttribute("aria-label","Search loaded activity");
 for(const [input,label] of [[from,"From date"],[to,"To date"]]){input.type="date";input.setAttribute("aria-label",label);}
 dates.append(from,to);dates.hidden=true;status.setAttribute("role","status");
 const reset=btn("Clear filters",()=>{search.value="";side.value=category.value=statusFilter.value=period.value="all";from.value=to.value="";actorFilter="";quickScope="all";changed();}),
  refresh=btn("Refresh",()=>restart()),exportButton=btn("Export filtered CSV",()=>exportRows());
 heading.append(refresh,exportButton);controls.append(search,side,category,statusFilter,period,dates,reset);
 const showMore=btn("Show more results",()=>{display+=DISPLAY;render();}),loadOlder=btn("Load older records",load);
 footer.append(showMore,loadOlder);root.append(heading,stats,controls,account,status,list,footer);
 function allRows(){return [...new Map([...older.values(),...live.values()].flatMap(m=>[...m])).values()].sort((a,b)=>millis(b.time)-millis(a.time));}
 function range(){
  const today=todayIST();if(period.value==="all")return ["",""];
  if(period.value==="custom")return [from.value,to.value];
  const days=period.value==="today"?0:Number(period.value)-1;
  const d=new Date(Date.parse(today+"T00:00:00+05:30")-days*86400000);return [todayIST(d.getTime()),today];
 }
 function filtered(){const [low,high]=range();return filterActivity(allRows().filter(scopeMatch),{side:side.value,category:category.value,status:statusFilter.value,from:low,to:high,search:search.value,actor:actorFilter},names);}
 function scopeMatch(r){return quickScope==="recent"?millis(r.time)>Date.now()-86400000:quickScope==="pending"?r.category==="Listings"&&/pending/i.test(r.status):quickScope==="conversations"?r.category==="Conversations":true;}
 function quick(scope){search.value="";side.value=category.value=statusFilter.value=period.value="all";from.value=to.value="";actorFilter="";quickScope=scope;changed();}
 function changed(){display=DISPLAY;dates.hidden=period.value!=="custom";render();}
 function schedule(){if(alive){clearTimeout(timer);timer=setTimeout(render,80);}}
 function nameOf(r){return safeText(r.name||names.get(r.actor)||(r.actor?"Account · "+r.actor.slice(0,8):"Account unavailable"));}
 function queueName(r){
  if(r.name&&r.actor){names.set(r.actor,r.name);return;}
  if((!r.actor&&!r.privateId&&!r.propertyId)||resolving.has(r.key))return;
  if(r.actor&&names.has(r.actor))return;
  resolving.add(r.key);nameQueue.push(r);pump();
 }
 function pump(){while(alive&&workers<6&&nameQueue.length){const r=nameQueue.shift();workers++;void resolve(r).finally(()=>{workers--;pump();});}}
 async function resolve(r){
  try{
   let privateId=r.privateId;
   if(!privateId&&r.propertyId){const p=await getDoc(doc(db,"marketplaceProperties",r.propertyId));privateId=p.exists()?p.data().proofDocumentId:"";}
   if(privateId&&!r.actor){
    if(!privateCache.has(privateId)){const p=await getDoc(doc(db,"marketplacePrivate",privateId));const d=p.exists()?p.data():{};privateCache.set(privateId,{actor:d.createdBy||"",name:d.createdByName||""});}
    const p=privateCache.get(privateId);r.actor=p.actor;r.name=p.name;
   }
   if(r.name&&r.actor){names.set(r.actor,r.name);schedule();return;}
   if(!r.actor||names.has(r.actor))return;
   const uid=r.actor,[a,b]=await Promise.allSettled([getDoc(doc(db,"sellerIdentity",uid)),getDoc(doc(db,"users",uid))]);
   let name=(a.status==="fulfilled"&&a.value.exists()?a.value.data().displayName:"")||(b.status==="fulfilled"&&b.value.exists()?b.value.data().name:"");
   if(!name){try{const q=await getDocs(query(collection(db,"marketDemands"),where("creatorUid","==",uid),limit(1)));name=q.docs[0]?.data().creatorName||"";}catch{}}
   names.set(uid,name);schedule();
  }catch{} 
 }
 function detail(r){
  dialog?.remove();dialog=el("dialog",undefined,"oa-dialog");
  const h=el("h3",r.title),p=el("p","Activity details"),body=el("div",undefined,"oa-detail");
  for(const [label,value] of [["Account",nameOf(r)],["Account type",r.side],["Recorded at",formatTime(r.time)],["Category",r.category],["Status",r.status],["Source",r.sourceLabel],["Details",safeText(r.detail)],["Reference",r.target]]){
   if(value){const row=el("p");row.append(el("strong",label+" · "),document.createTextNode(String(value)));body.append(row);}
  }
  const actions=el("div",undefined,"oa-footer");
  if(r.actor)actions.append(btn("View account activity",()=>{actorFilter=r.actor;dialog.close();changed();}));
  actions.append(btn("Close",()=>dialog.close()));dialog.append(h,p,body,actions);root.append(dialog);
  dialog.addEventListener("close",()=>{dialog?.remove();dialog=null;},{once:true});dialog.showModal();
 }
 function render(){
  if(!alive)return;
  const all=allRows(),rows=filtered(),now=Date.now(),recent=all.filter(r=>millis(r.time)>now-86400000).length;
  stats.replaceChildren();for(const [label,n] of [["Loaded records",all.length],["Last 24h · loaded",recent],["Pending listings",all.filter(r=>r.category==="Listings"&&/pending/i.test(r.status)).length],["Conversations",all.filter(r=>r.category==="Conversations").length]]){
   const box=el("div",undefined,"oa-stat");const scope={"Loaded records":"all","Last 24h · loaded":"recent","Pending listings":"pending","Conversations":"conversations"}[label];box.append(countButton(n,label,()=>quick(scope)),el("span",label));stats.append(box);
  }
  const selected=statusFilter.value,options=[...new Set(all.map(r=>r.status).filter(Boolean))].sort();
  const signature=options.join("|");if(statusFilter.dataset.options!==signature){statusFilter.replaceChildren();for(const [v,t] of [["all","All statuses"],...options.map(x=>[x,x])]){const o=el("option",t);o.value=v;statusFilter.append(o);}statusFilter.value=options.includes(selected)?selected:"all";statusFilter.dataset.options=signature;}
  const visible=filtered();account.replaceChildren();account.hidden=!actorFilter&&quickScope==="all";
  if(quickScope!=="all")account.append(el("span","Showing "+quickScope),btn("Clear quick filter",()=>quick("all")));
  if(actorFilter)account.append(el("span","Account filter active"),btn("Remove account filter",()=>{actorFilter="";changed();}));
  status.textContent=(errors.size?"Some sources could not load. Use Refresh to retry. ":"")+"Showing "+Math.min(display,visible.length)+" of "+visible.length+" matching loaded records · IST. Older records may need loading.";
  list.replaceChildren();if(!visible.length)list.append(el("p","No matching activity in loaded records."));
  for(const r of visible.slice(0,display)){
   const card=el("article",undefined,"oa-card"),line=el("div",undefined,"oa-line");
   line.append(el("span",r.side==="buyer"?"Buyer":r.side==="crm"?"CRM":"Seller","oa-badge"),el("strong",r.title));
   if(r.status)line.append(el("span",safeText(r.status),"oa-status"));
   card.append(line,el("p",nameOf(r)+" · "+formatTime(r.time)));
   if(r.detail)card.append(el("p",safeText(r.detail)));
   card.append(btn("View details",()=>detail(r),"oa-detail-button"));list.append(card);
  }
  showMore.hidden=visible.length<=display;loadOlder.hidden=![...more.values()].some(Boolean);
  for(const r of all)queueName(r);
 }
 function subscribe(){
  const g=++generation;
  for(const [source,field] of SOURCES){
   const stop=onSnapshot(query(collection(db,source),orderBy(field,"desc"),limit(PAGE)),snap=>{
    if(!alive||g!==generation)return;
    const m=new Map();for(const s of snap.docs){const r=normalizeActivity(source,s.id,s.data());if(r)m.set(r.key,r);}
    const prev=live.get(source);
    if(prev&&older.has(source)&&snap.size===PAGE){const archive=older.get(source),tail=millis(m.get(source+"/"+snap.docs.at(-1).id)?.time);
     for(const [k,r] of prev)if(!m.has(k)&&millis(r.time)<=tail)archive.set(k,r);
    }
    live.set(source,m);
    if(!older.has(source)){cursors.set(source,snap.docs.at(-1)||null);more.set(source,snap.size===PAGE);}
    errors.delete(source);schedule();
   },()=>{if(g===generation){errors.add(source);more.set(source,false);schedule();}});
   stops.push(stop);
  }
 }
 function restart(){
  generation++;stops.forEach(f=>f());stops=[];live.clear();older.clear();cursors.clear();more.clear();errors.clear();
  nameQueue=[];resolving.clear();privateCache.clear();display=DISPLAY;status.textContent="Refreshing activity…";subscribe();
 }
 async function load(){
  loadOlder.disabled=true;const g=generation;
  await Promise.all(SOURCES.map(async([source,field])=>{
   if(!more.get(source)||!cursors.get(source))return;
   try{const snap=await getDocs(query(collection(db,source),orderBy(field,"desc"),startAfter(cursors.get(source)),limit(PAGE)));
    if(g!==generation||!alive)return;
    const m=older.get(source)||new Map();for(const s of snap.docs){const r=normalizeActivity(source,s.id,s.data());if(r)m.set(r.key,r);}
    older.set(source,m);cursors.set(source,snap.docs.at(-1)||cursors.get(source));more.set(source,snap.size===PAGE);
   }catch{errors.add(source);}
  }));loadOlder.disabled=false;schedule();
 }
 function exportRows(){
  const rows=filtered();if(!rows.length){status.textContent="No filtered records to export.";return;}
  const blob=new Blob(["\uFEFF",csvForActivity(rows,names)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=el("a");
  a.href=url;a.download="jameenghar-activity-"+todayIST()+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 search.oninput=side.onchange=category.onchange=statusFilter.onchange=period.onchange=from.onchange=to.onchange=changed;
 subscribe();
 return ()=>{alive=false;generation++;clearTimeout(timer);stops.forEach(f=>f());dialog?.remove();root.replaceChildren();};
}
