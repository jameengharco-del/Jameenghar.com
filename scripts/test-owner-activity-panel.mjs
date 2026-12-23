import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as data from "../owner-activity-data.js";
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={add:()=>{}};this.value="";this.hidden=false;this.textContent="";}
 append(...xs){for(const x of xs){this.children.push(x);if(this.tag==="select"&&this.children.length===1)this.value=x.value;}}
 replaceChildren(...xs){this.children=[];this.append(...xs);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,f){this["on"+k]=f;}
 showModal(){this.open=true;}
 close(){this.open=false;this.onclose?.();}
 remove(){}
 find(fn){if(fn(this))return this;for(const c of this.children){const f=c?.find?.(fn);if(f)return f;}return null;}
}
const wait=()=>new Promise(r=>setTimeout(r,120));
test("Owner panel loads, filters, opens details, refreshes and stops subscriptions",async()=>{
 const stamp={toMillis:()=>Date.parse("2026-12-23T10:00:00+05:30")};
 const fixture={marketDemands:[{id:"abcdefghijklmnopqrst",data:()=>({creatorUid:"buyer-1",creatorName:"Asha",source:"visitor",status:"open",purpose:"Buy",createdAt:stamp})}],
 ownerActivity:[{id:"event",data:()=>({actorUid:"seller-1",side:"seller",action:"send_message",targetId:"abcdefghijklmnopqrst",createdAt:stamp})}]};
 const subscriptions=[],storage=new Map(),document={head:new Element("head"),createElement:t=>new Element(t),createTextNode:t=>({textContent:t}),querySelector:()=>null};
 const ctx={...data,countButton:(n,label,fn)=>{const b=new Element("button");b.textContent=String(n);b.onclick=fn;return b;},document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout,clearTimeout,Date,Blob,URL,
  collection:(_db,name)=>({name}),doc:()=>({}),query:(c)=>c,orderBy:()=>{},limit:()=>{},startAfter:()=>{},
  onSnapshot:(q,cb)=>{const x={stopped:false};subscriptions.push(x);queueMicrotask(()=>cb({docs:fixture[q.name]||[],size:(fixture[q.name]||[]).length}));return ()=>x.stopped=true;},
  getDoc:async()=>({exists:()=>false}),getDocs:async()=>({docs:[]})};
 vm.createContext(ctx);
 const source=fs.readFileSync(new URL("../owner-activity-panel.js",import.meta.url),"utf8").replace(/^import .*;$/gm,"").replaceAll("export function ","function ");
 vm.runInContext(source,ctx);
 const root=new Element("section"),stop=ctx.mountOwnerActivity(root,{});await wait();
 const side=root.find(x=>x.attrs?.["aria-label"]==="Account type");assert.ok(side);
 side.value="buyer";side.onchange();await wait();
 const detail=root.find(x=>x.tag==="button"&&x.textContent==="View details");assert.ok(detail);detail.onclick();
 const dialog=root.find(x=>x.tag==="dialog");assert.ok(dialog?.open);
 root.find(x=>x.tag==="button"&&x.textContent==="Close").onclick();
 root.find(x=>x.tag==="button"&&x.textContent==="Refresh").onclick();await wait();
 assert.ok(subscriptions.slice(0,8).every(s=>s.stopped));
 stop();assert.ok(subscriptions.every(s=>s.stopped));
});
