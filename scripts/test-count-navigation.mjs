import test from "node:test";
import assert from "node:assert/strict";
import {countButton,openCountList} from "../count-navigation.js";
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,f){this["on"+k]=f;}
 showModal(){this.open=true;}
 close(){this.open=false;this.onclose?.();}
 remove(){}
}
test("a count opens only its supplied records and the selected record",()=>{
 const body=new Element("body");
 globalThis.document={body,createElement:t=>new Element(t),getElementById:()=>null};
 const selected=[{id:"one"},{id:"two"}];let opened;
 const b=countButton(2,"Pending",()=>openCountList({title:"Pending",records:selected,label:r=>r.id,onOpen:r=>opened=r.id}));
 assert.equal(b.textContent,"2");b.onclick();
 const dialog=body.children[0];assert.equal(dialog.open,true);
 const rows=dialog.children.filter(x=>x.className==="report-drill-row");assert.equal(rows.length,2);
 rows[1].children[1].onclick();assert.equal(opened,"two");assert.equal(dialog.open,false);
 delete globalThis.document;
});
test("zero opens an empty result",()=>{
 const body=new Element("body");globalThis.document={body,createElement:t=>new Element(t),getElementById:()=>null};
 openCountList({title:"Visits",records:[],label:()=>""});
 assert.ok(body.children[0].children.some(x=>x.textContent==="No matching records."));
 delete globalThis.document;
});
