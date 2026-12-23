// Show only the records represented by the selected count.
export function openCountList({title,records,label,detail=()=>"",onOpen}){
 document.getElementById("countRecordList")?.remove();
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const dialog=make("dialog");dialog.id="countRecordList";dialog.className="report-drilldown";
 dialog.append(make("h2",title),make("p",records.length+" matching records"));
 if(!records.length)dialog.append(make("p","No matching records."));
 for(const record of records){
  const row=make("div");row.className="report-drill-row";
  const info=make("div");info.append(make("strong",label(record)||"Record"),make("p",detail(record)||""));row.append(info);
  if(onOpen){const b=make("button","Open record");b.type="button";b.onclick=()=>{dialog.close();onOpen(record);};row.append(b);}
  dialog.append(row);
 }
 const close=make("button","Close");close.type="button";close.onclick=()=>dialog.close();dialog.append(close);
 document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
}
export function countButton(value,label,onClick){
 const b=document.createElement("button");b.type="button";b.className="report-number";b.textContent=String(value);
 b.setAttribute("aria-label",label+" · "+value+" · Open matching records");b.onclick=onClick;return b;
}
