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
 const section=node("section");root.append(section);
 return onSnapshot(collection(db,"socialPublishing"),snap=>{
  section.replaceChildren(node("h3","Manage social posts"),node("p","Recorded posts · automatic deletion and reposting unavailable. Use the platform steps below."));
  let count=0;
  for(const s of snap.docs){
   const d=s.data();
   for(const item of records(s.id,d)){
    count++;
    const card=node("article","","oc-card"),box=node("div");
    card.append(node("h3",item.label),node("p",d.propertyTitle||s.id));
    if(item.cross)card.append(node("p","Facebook + Instagram · "+item.cross));
    if(item.youtube)card.append(link("Watch on YouTube ↗","https://youtube.com/shorts/"+encodeURIComponent(item.youtube)));
    if(item.file)card.append(link("Watch on website ↗","/vatika/video/"));
    for(const task of ["Delete","Repost"]){
     const btn=node("button",task+" · platform steps","oc-action");btn.type="button";btn.onclick=()=>actions(box,item,d,task);card.append(btn);
    }
    card.append(box);section.append(card);
   }
  }
  if(!count)section.append(node("p","No post IDs recorded."));
 },()=>section.textContent="Unable to load social posts.");
}
