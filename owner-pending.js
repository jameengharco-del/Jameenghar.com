import {collection,query,where,onSnapshot,getDoc,doc} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
export function mountPending(root,db,side){
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text||"";return n};
 const btn=[...side.querySelectorAll("button")].find(b=>b.textContent.includes("Pending Properties"));
 const badge=el("span","…");badge.className="activity-count";btn?.append(badge);
 const field=el("input");field.type="search";field.placeholder="Search seller, title or locality";field.setAttribute("aria-label",field.placeholder);
 field.style.cssText="width:100%;max-width:520px;margin:12px 0;padding:12px";
 const status=el("p","Loading pending properties…"),list=el("div");status.role="status";
 const all=el("a","Open verification queue");all.href="./smart-matching.html#owner-review";
 root.replaceChildren(el("h2","Pending Properties"),all,el("br"),field,status,list);
 let generation=0,rows=[];
 function filter(){
  let count=0;
  for(const card of rows){card.hidden=!card.textContent.toLowerCase().includes(field.value.trim().toLowerCase());card.style.setProperty("display",card.hidden?"none":"flex","important");if(!card.hidden)count++}
  status.textContent=count+" of "+rows.length+" pending";
 }
 field.oninput=filter;
 const stop=onSnapshot(query(collection(db,"marketplaceProperties"),where("status","==","pending_verification")),snap=>{
  const version=++generation;
  badge.textContent=String(snap.size);list.replaceChildren();
  rows=[...snap.docs].sort((a,b)=>(b.data().createdAt?.seconds||0)-(a.data().createdAt?.seconds||0)).map(item=>{
   const p=item.data(),card=el("article"),by=el("strong","Checking seller…");
   card.className="oc-card";card.style.cssText="padding:20px;margin:12px 0;overflow-wrap:anywhere";
   const link=el("a","Review property →");link.className="oc-action";
   link.href="./smart-matching.html?review="+encodeURIComponent(item.id)+"#owner-review";
   const info=[p.propertyType,p.transactionType,p.locality,p.city,[p.area,p.areaUnit].filter(Boolean).join(" "),p.askingPrice?"₹"+Number(p.askingPrice).toLocaleString("en-IN"):""].filter(Boolean).join(" · ");
   card.append(by,el("h3",p.title||"Property"),el("p",info),el("p","Pending verification · "+(p.createdAt?.toDate?.().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})||"")),link);list.append(card);
   async function seller(){
    try{
     if(!p.proofDocumentId||p.proofDocumentId.includes("/"))throw Error();
     const d=(await getDoc(doc(db,"marketplacePrivate",p.proofDocumentId))).data();
     if(!d||d.recordId!==item.id)throw Error();
     if(version===generation)by.textContent="Submitted by "+(d.createdByName||"Name unavailable")+(d.declaredListerType?" · "+d.declaredListerType:"");
    }catch{by.textContent="Seller name unavailable"}
    if(version===generation)filter()
   }
   Promise.resolve().then(seller);return card
  });filter()
 },()=>{generation++;list.replaceChildren();rows=[];badge.textContent="–";status.textContent="Unable to load pending properties. Check owner access and reload."});
 return ()=>{generation++;stop();badge.remove();root.replaceChildren()}
}