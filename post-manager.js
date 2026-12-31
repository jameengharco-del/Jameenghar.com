import {getAuth} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
const service="https://jameenghar-social-publisher-preview.jameenghar-co.workers.dev";
const filmURL="https://jameenghar.com/vatika/buyer45.mp4";
function bulk(card,id,d,output,film=false){
 const keys=["facebook","instagram","youtube"].filter(k=>film?!d.channels?.[k]?.postId&&(["not_selected","published_manually"].includes(d.channels?.[k]?.status)||(k==="instagram"&&d.channels[k]?.status==="delivery_unknown"&&d.channels[k].film===filmURL)):d.channels?.[k]?.postId);
 card.append(node("p",keys.map(k=>k+" · "+d.channels[k].status).join(" / ")));
 for(const action of film?["publish"]:["delete","repost"]){
  const targets=film?keys:keys.filter(k=>d.channels[k].status===(action==="delete"?"published":"deleted"));
  if(!targets.length)continue;
  const label=film?(d.channels?.instagram?.status==="delivery_unknown"?"Check history and recover 45s Reel":"Publish 45s Reel"):action==="delete"?"Delete":"Repost";
  const btn=node("button",label+" on "+targets.join(", "),"oc-action");
  btn.type="button";card.append(btn);
  btn.onclick=async()=>{
   if(output.dataset.busy)return;
   output.dataset.busy="true";btn.disabled=true;
   output.textContent="Checking all selected channels…";
   try{
    const health=await (await fetch(service+"/health",{cache:"no-store"})).json();
    if(health.postManagement!==1)throw Error("Cloudflare update required. No posts changed.");
    const user=getAuth().currentUser;
    if(!user)throw Error("Sign in as Owner.");
    async function run(platform,dryRun){
     const res=await fetch(service+"/manage-post",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await user.getIdToken()},
      body:JSON.stringify({marketplacePropertyId:id,platform,action,dryRun,confirmed:!dryRun,film:film?filmURL:d.channels[platform].film,automatic:!!d.autoPublishConsent,postId:d.channels[platform].postId})});
     const data=await res.json();
     if(!res.ok||!data.ok)throw Error(platform+" · "+(data.reason||data.status||"check access"));
     return data.status;
    }
    for(const k of targets)await run(k,true);
    if(!confirm((film?"Vatika Road · 250 sq ft · ₹35 lakh · 45 seconds. ":"")+label+" "+(d.propertyTitle||id)+" on "+targets.join(", ")+"? "+(action==="delete"?"Views and comments may be permanently lost.":"This creates new public posts."))){
     output.textContent="Cancelled. No changes.";return;
    }
    output.textContent="Keep this page open.";
    for(const k of targets){
     try{output.append(node("p",k+" · "+await run(k,false)))}
     catch(e){output.append(node("p",k+" · Check the account before retrying. "+e.message))}
    }
   }catch(e){output.textContent="Preflight stopped. "+e.message}
   finally{delete output.dataset.busy;btn.disabled=false}
  };
 }
}
import {collection,onSnapshot} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
const meta="https://business.facebook.com/latest/posts?business_id=1467080753159566&asset_id=1467068986494076";
const studio="https://studio.youtube.com/channel/UCImzmjXbk7Rs961VD1aTGqA/videos/short";
const node=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text||"";if(cls)n.className=cls;return n};
function link(label,to){
 const a=node("a",label,"oc-action");a.href=to;a.target="_blank";a.rel="noopener noreferrer";return a;
}
function records(id,d){
 const rows=[];
 if(id==="vJZ3zmYeZTU1uXV3kufY"){
  rows.push({label:"Gold logo · 23 sec · Vatika Road",cross:"122120476857559616",instagram:"18120262478162682",youtube:"qnpgI8tYf98",file:"/vatika/listing.mp4",url:"https://jameenghar.com/vatika/"},
   {label:"Earlier female voice · 14 sec",cross:"122120399973559616",instagram:"18384677614300498",youtube:"lKz4A99Owlo"});
 }
 if(d.metaCrosspostId)rows.push({label:"Manual cross-post",cross:d.metaCrosspostId});
 const automatic={label:"Channel delivery"};
 for(const k of ["facebook","instagram","youtube","linkedin"]){
  const item=d.channels?.[k];if(item?.postId)automatic[k]=String(item.postId);
 }
 if(Object.keys(automatic).length>1)rows.push(automatic);
 return rows;
}
function actions(box,entry,job,task){
 box.replaceChildren(node("h4",task+" · "+entry.label));
 box.append(node("p","Manual action required on each platform. These links open official tools. Opening this panel does not change any live posts."));
 if(task==="Delete"){
  box.append(node("p","Match the ID and duration before deleting. Comments and views may be lost. Check both Meta accounts separately."));
 }else{
  box.append(node("p","Check availability and price before reposting. A repost creates a new post."));
  if(entry.file){const save=link("Download Reel",entry.file);save.download="JameenGhar-Vatika.mp4";box.append(save)}
  box.append(link("Review listing",entry.url||"/?property="+encodeURIComponent(job.propertyId)));
 }
 const list=node("ol");
 for(const [key,name] of [["facebook","Facebook"],["instagram","Instagram"],["youtube","YouTube"],["linkedin","LinkedIn"]]){
  const id=entry[key]||(["facebook","instagram"].includes(key)?entry.cross:null);if(!id)continue;
  const line=node("li");
  const dest=key==="youtube"?(task==="Delete"?"https://studio.youtube.com/video/"+encodeURIComponent(id)+"/edit":studio):key==="linkedin"?"https://www.linkedin.com/":meta;
  line.append(link(name+" ↗",dest),node("code","  "+id));
  list.append(line);
 }
 box.append(list);
}
export function mountPostManager(root,db){
 const section=node("section"),output=node("div");output.setAttribute("role","status");root.append(output,section);
 return onSnapshot(collection(db,"socialPublishing"),snap=>{
  section.replaceChildren(node("h3","Manage social posts · Reels"),node("p","Channel delivery uses verified post IDs. Repost is available after confirmed deletion. Older manual posts use platform steps."));
  section.append(link("Check connections & automatic posting","/smart-matching.html#owner-publishing"));let count=0;
  for(const s of snap.docs){
   const d=s.data();
   if(s.id==="vJZ3zmYeZTU1uXV3kufY"){
    const filmCard=node("article","","oc-card");
    filmCard.append(node("h3","Vatika Road · 45s buyer reel"),link("Preview approved film",filmURL));
    if(d.sourceVideoUrl||d.autoPublishConsent)filmCard.append(node("p","An existing media job needs review."));
    else bulk(filmCard,s.id,d,output,true);section.append(filmCard);
   }
   for(const item of records(s.id,d)){
    count++;
    const card=node("article","","oc-card"),box=node("div");
    card.append(node("h3",item.label),node("p",d.propertyTitle||s.id));
    if(item.cross)card.append(node("p","Facebook + Instagram · "+item.cross));
    if(item.youtube&&!(item.label==="Channel delivery"&&d.channels.youtube.status==="deleted"))card.append(link("Watch on YouTube ↗","https://youtube.com/shorts/"+encodeURIComponent(item.youtube)));
    if(item.file)card.append(link("Watch on website ↗","/vatika/video/"));
    if(item.label==="Channel delivery"){bulk(card,s.id,d,output);for(const key of ["facebook","instagram","youtube"])if(item[key])card.append(node("p",key+" ID · "+item[key]))}
    for(const task of ["Delete","Repost"]){
     const btn=node("button",task+" · platform steps","oc-action");btn.type="button";btn.onclick=()=>actions(box,item,d,task);card.append(btn);
    }
    card.append(box);section.append(card);
   }
  }
  if(!count)section.append(node("p","No post IDs recorded."));
 },()=>section.textContent="Unable to load social posts.");
}
