import {categories,methods,paise,totals,validateExpense,validatePayment} from './khata-core.js';
const $=id=>document.getElementById('kh-'+id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n/100);
const date=n=>new Date(n).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const localNow=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const input=(name,label,type='text',value='',extra='')=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+' required></label>';
const select=(name,label,values)=>'<label>'+esc(label)+'<select name="'+name+'">'+values.map(v=>'<option>'+esc(v)+'</option>').join('')+'</select></label>';
let api,sites=[],siteId='',entries=[],payments=[],account='',party='',stopSites,stopSite,dialogAction='',selectedEntry='',user;
const status=t=>{$('status').textContent=t;};
const fail=e=>status(e.message||'Could not complete the request.');
function openDialog(action,id=''){
  dialogAction=action;selectedEntry=id;
  const e=entries.find(x=>x.id===id);
  let html='',title='';
  if(action==='site'||action==='edit-site'){const s=action==='edit-site'?sites.find(x=>x.id===siteId):null;
    title=s?'Edit construction site':'Create construction site';html=input('name','Site name','text',s?.name||'','maxlength="100"')+
    '<label>Planned budget ₹ (optional)<input name="budget" type="number" min="0" step="0.01" value="'+(s?.budget?(s.budget/100).toFixed(2):'')+'"></label>';}
  if(action==='expense'){title='Add expense';html=select('category','Account / category',categories)+
    input('description','What was purchased or paid for?','text','','maxlength="200"')+
    '<label>Supplier / worker (optional)<input name="supplier" maxlength="120"></label>'+
    input('amount','Total expense ₹','number','','min="0.01" step="0.01"')+
    input('paid','Paid now ₹','number','0','min="0" step="0.01"')+
    select('method','Payment method',['Unpaid',...methods.slice(0,3)])+input('occurredAt','Date and time','datetime-local',localNow());}
  if(action==='payment'&&e){title='Record payment';html='<p>Pending for '+esc(e.description)+' · '+money(e.amount-e.paid)+'</p>'+
    input('amount','Payment ₹','number',((e.amount-e.paid)/100).toFixed(2),'min="0.01" step="0.01"')+
    select('method','Payment method',methods.slice(0,3))+input('occurredAt','Date and time','datetime-local',localNow());}
  if(action==='void'){title='Void expense';html='<p>This entry and its payment history will remain in the audit record and leave totals.</p>'+
    input('reason','Reason','text','','maxlength="200"');}
  $('dialog-title').textContent=title;$('form').innerHTML=html+'<button class="kh-primary" type="submit">Save</button>';
  $('dialog').showModal();
}
function watchSite(id){
  stopSite?.();siteId=id;entries=[];payments=[];account='';party='';
  if(!id){render();return;}
  stopSite=api.watchSite(id,data=>{entries=data.entries;payments=data.payments;render();});
}
function render(){
  const site=sites.find(s=>s.id===siteId), t=totals(entries,site?.budget||0);
  $('add').disabled=!site;$('export').disabled=!site;$('edit-site').disabled=!site;
  $('summary').innerHTML=[['Total expense',money(t.amount)],['Paid',money(t.paid)],['Pending payment',money(t.pending)],['Budget remaining',t.remaining===null?'No budget set':money(t.remaining)]]
    .map(([k,v],i)=>'<div class="kh-stat '+(i===2?'pending':'')+'"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  $('accounts').innerHTML='<button class="kh-account" data-account="" aria-pressed="'+(!account)+'"><span>All accounts</span><span>'+money(t.amount)+'</span></button>'+
    Object.entries(t.accounts).map(([k,v])=>{
      const parties={};for(const e of entries.filter(e=>!e.voided&&e.category===k&&e.supplier))parties[e.supplier]=(parties[e.supplier]||0)+e.amount;
      return '<button class="kh-account" data-account="'+esc(k)+'" aria-pressed="'+(account===k&&!party)+'"><span>'+esc(k)+'</span><span>'+money(v.amount)+'</span></button>'+
        Object.entries(parties).map(([p,n])=>'<button class="kh-account kh-party" data-account="'+esc(k)+'" data-party="'+esc(p)+'" aria-pressed="'+(account===k&&party===p)+'"><span>'+esc(p)+'</span><span>'+money(n)+'</span></button>').join('');
    }).join('');
  $('ledger-title').textContent=party||account||'All entries';
  const list=entries.filter(e=>(!account||e.category===account)&&(!party||e.supplier===party)).sort((a,b)=>b.occurredAt-a.occurredAt);
  const subtotal=totals(list);$('ledger-summary').textContent=list.length+' entries · Paid '+money(subtotal.paid)+' · Pending '+money(subtotal.pending);
  $('ledger').innerHTML=list.map(e=>{
    const ps=payments.filter(p=>p.entryId===e.id).sort((a,b)=>b.occurredAt-a.occurredAt);
    return '<article class="kh-entry"><div><strong>'+esc(e.description)+'</strong><small>'+esc(e.category)+' · '+esc(date(e.occurredAt))+'</small>'+
      '<small>'+esc(e.supplier||'')+(e.supplier?' · ':'')+esc(e.method)+' · Initially paid '+money(e.paid-ps.reduce((n,p)=>n+p.amount,0))+'</small>'+
      (e.voided?'<small>Voided · '+esc(e.voidReason)+'</small>':'')+
      ps.map(p=>'<div class="kh-payment">'+esc(date(p.occurredAt))+' · '+esc(p.method)+' · '+money(p.amount)+'</div>').join('')+
      (!e.voided?'<div class="kh-entry-actions">'+(e.paid<e.amount?'<button data-pay="'+esc(e.id)+'">Add payment</button>':'')+
        '<button data-void="'+esc(e.id)+'">Void</button></div>':'')+'</div><div class="kh-amount">'+money(e.amount)+
      '<small>Pending '+money(e.amount-e.paid)+'</small></div></article>';
  }).join('')||'<p class="kh-muted">No entries yet. Add an expense to start this account.</p>';
}
function begin(u){
  user=u;stopSites?.();stopSite?.();sites=[];entries=[];payments=[];siteId='';account='';party='';
  $('auth').hidden=!!u?.emailVerified;$('workspace').hidden=!u?.emailVerified;
  if(!u){$('auth').innerHTML='<h2>Sign in to JameenGhar</h2><p class="kh-muted">Your existing JameenGhar account opens this private workspace.</p><form id="kh-login">'+
    input('email','Email','email','','autocomplete="username"')+input('password','Password','password','','autocomplete="current-password"')+
    '<button class="kh-primary">Sign in</button></form><p><a href="/?buyer=1">Create or recover your JameenGhar account</a></p>';return;}
  if(!u.emailVerified){$('auth').innerHTML='<h2>Verify your email</h2><p>Verify your JameenGhar email to open the private workspace.</p><button id="kh-verify">Send verification email</button>';return;}
  stopSites=api.watchSites(list=>{
    sites=list.sort((a,b)=>b.createdAt-a.createdAt);
    $('sites').innerHTML=sites.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('');
    const next=sites.some(s=>s.id===siteId)?siteId:sites[0]?.id||'';
    $('sites').value=next;if(next!==siteId)watchSite(next);else render();
    if(!next)status('Create your first construction site to begin.');
  });
}
$('sites').onchange=e=>watchSite(e.target.value);
$('new-site').onclick=()=>openDialog('site');$('add').onclick=()=>openDialog('expense');
$('edit-site').onclick=()=>openDialog('edit-site');
$('close').onclick=()=>$('dialog').close();
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-account')){account=b.dataset.account;party=b.dataset.party||'';render();}
  if(b.dataset.pay)openDialog('payment',b.dataset.pay);
  if(b.dataset.void)openDialog('void',b.dataset.void);
  if(b.id==='kh-verify')try{await api.verify();status('Verification email requested.');}catch(err){fail(err);}
});
document.addEventListener('submit',async e=>{
  if(e.target.id==='kh-login'){
    e.preventDefault();const p=Object.fromEntries(new FormData(e.target));
    try{await api.login(p.email,p.password);e.target.reset();}catch(err){fail(err);}return;
  }
  if(e.target!==$('form'))return;e.preventDefault();
  const p=Object.fromEntries(new FormData(e.target)),button=e.target.querySelector('button');button.disabled=true;
  try{
    if(dialogAction==='site'||dialogAction==='edit-site'){
      if(!p.name.trim())throw Error('Enter a site name.');
      const data={name:p.name.trim(),budget:p.budget?paise(p.budget):0};
      if(dialogAction==='edit-site')await api.updateSite(siteId,data);else await api.addSite(data);
    }else if(dialogAction==='expense'){
      const data=validateExpense({category:p.category,description:p.description.trim(),supplier:p.supplier.trim(),
        amount:paise(p.amount),paid:paise(p.paid),method:p.method,occurredAt:new Date(p.occurredAt).getTime()});
      await api.addExpense(siteId,data);
    }else if(dialogAction==='payment'){
      const entry=entries.find(x=>x.id===selectedEntry),amount=paise(p.amount);
      if(!entry)throw Error('Entry unavailable.');validatePayment(amount,entry,p.method);
      await api.pay(siteId,selectedEntry,{amount,method:p.method,occurredAt:new Date(p.occurredAt).getTime()});
    }else if(dialogAction==='void'){
      if(!p.reason.trim())throw Error('Enter a reason.');await api.voidEntry(siteId,selectedEntry,p.reason.trim());
    }
    $('dialog').close();status('Saved.');
  }catch(err){fail(err);$('dialog').close();}finally{button.disabled=false;}
});
$('export').onclick=()=>{
  const safe=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[['Record type','Date','Account','Description','Supplier','Expense INR','Paid INR','Pending INR','Method','Voided'],
    ...entries.flatMap(e=>{
      const ps=payments.filter(p=>p.entryId===e.id), initial=e.paid-ps.reduce((n,p)=>n+p.amount,0);
      return [['Expense',date(e.occurredAt),e.category,e.description,e.supplier,e.amount/100,initial/100,(e.amount-e.paid)/100,e.method,e.voided?'Yes':'No'],
        ...ps.map(p=>['Payment',date(p.occurredAt),e.category,e.description,e.supplier,0,p.amount/100,'',p.method,e.voided?'Yes':'No'])];
    })];
  const blob=new Blob([rows.map(r=>r.map(safe).join(',')).join('\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='jameenghar-site-khata.csv';a.click();URL.revokeObjectURL(url);
};
async function boot(){
  try{
    let pendingUser;
    const receiveUser=u=>{if(api)begin(u);else pendingUser=u;};
    if(['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).get('preview')==='1'){
      const {connectDemo}=await import('./khata-demo.js');api=connectDemo(receiveUser);
      document.querySelector('.kh-lock').textContent='Local sample preview';
      const links=document.querySelectorAll('.kh-nav nav a');links[0].href='/';links[1].href='/placements.html';links[1].textContent='JREAL placement preview';
      document.querySelector('.kh-brand').href='/';
    }else{
      const {connectFirebase}=await import('./khata-firebase.js');api=await connectFirebase(receiveUser,fail);
    }
    if(pendingUser!==undefined)begin(pendingUser);
  }catch(err){fail(err);}
}
boot();
