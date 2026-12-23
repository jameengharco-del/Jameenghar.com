// Loopback-only fictional preview. Never used by the hosted workspace.
export function connectDemo(onUser){
  const key='jg-khata-preview-v1', now=Date.now();
  const initial=()=>({sites:[
    {id:'site1',name:'Mansarovar · Residential site',budget:250000000,createdAt:now-3600000},
    {id:'site2',name:'Jagatpura · Renovation',budget:80000000,createdAt:now-72000000}],
    entries:[
      {id:'e1',siteId:'site1',category:'Steel & iron',description:'TMT steel · 1 tonne',supplier:'Sample Steel Traders',amount:6500000,paid:5000000,method:'Online',occurredAt:now-3600000,voided:false,voidReason:''},
      {id:'e2',siteId:'site1',category:'Labour',description:'Masonry team wages',supplier:'Sample labour team',amount:1800000,paid:1800000,method:'Cash',occurredAt:now-7200000,voided:false,voidReason:''},
      {id:'e3',siteId:'site1',category:'Cement',description:'100 cement bags',supplier:'Sample Cement Shop',amount:4200000,paid:4200000,method:'Cheque',occurredAt:now-86400000,voided:false,voidReason:''},
      {id:'e4',siteId:'site1',category:'Transport',description:'Material delivery',supplier:'Sample Transport',amount:250000,paid:0,method:'Unpaid',occurredAt:now-90000000,voided:false,voidReason:''}],payments:[]});
  let data;try{data=JSON.parse(localStorage.getItem(key))||initial();}catch{data=initial();}
  const sites=new Set(), watches=new Set();
  const save=()=>{localStorage.setItem(key,JSON.stringify(data));for(const cb of sites)cb(data.sites);for(const w of watches)w.cb({entries:data.entries.filter(e=>e.siteId===w.id),payments:data.payments.filter(e=>e.siteId===w.id)});};
  const id=()=>crypto.randomUUID();
  queueMicrotask(()=>onUser({email:'Preview account',emailVerified:true}));
  return {
    watchSites:cb=>{sites.add(cb);cb(data.sites);return ()=>sites.delete(cb);},
    watchSite:(id,cb)=>{const w={id,cb};watches.add(w);cb({entries:data.entries.filter(e=>e.siteId===id),payments:data.payments.filter(e=>e.siteId===id)});return ()=>watches.delete(w);},
    addSite:async d=>{data.sites.push({...d,id:id(),createdAt:Date.now()});save();},
    updateSite:async(id,d)=>{const s=data.sites.find(s=>s.id===id);if(!s)throw Error('Site unavailable.');Object.assign(s,d);save();},
    addExpense:async(siteId,d)=>{data.entries.push({...d,siteId,id:id(),voided:false,voidReason:''});save();},
    pay:async(siteId,entryId,d)=>{const e=data.entries.find(e=>e.siteId===siteId&&e.id===entryId);if(!e||e.voided||d.amount>e.amount-e.paid)throw Error('Invalid payment.');
      e.paid+=d.amount;data.payments.push({...d,siteId,entryId,id:id()});save();},
    voidEntry:async(siteId,entryId,reason)=>{const e=data.entries.find(e=>e.siteId===siteId&&e.id===entryId);if(!e)throw Error('Entry unavailable.');e.voided=true;e.voidReason=reason;save();}
  };
}
