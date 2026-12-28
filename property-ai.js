export function localFilters(q,rows){
 const amount=q.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|लाख|crore|करोड़|k|हजार)/i)
 const max=amount?Number(amount[1])*(/crore|करोड़/i.test(amount[2])?1e7:/^k$|हजार/i.test(amount[2])?1e3:1e5):0
 const place=rows.flatMap(p=>[p.locality,p.city]).filter(Boolean).sort((a,b)=>b.length-a.length).find(s=>q.toLowerCase().includes(s.toLowerCase()))||(/jaipur|जयपुर/i.test(q)?'Jaipur':'')
 const kind=['Flat','House','Plot','Villa','Commercial'].find((k,i)=>[/flat|apartment|फ्लैट/i,/house|मकान/i,/plot|land|प्लॉट/i,/villa|विला/i,/commercial|दुकान/i][i].test(q))||''
 return {place,kind,purpose:/rent|किरा/i.test(q)?'Rent':/buy|खरीद/i.test(q)?'Buy':'',max}
}
export function match(rows,f){
 const place=String(f.place||'').toLowerCase().trim()
 const min=Number(f.min||0),max=Number(f.max||0)
 if(![min,max].every(n=>Number.isFinite(n)&&n>=0)||!(min||max||place||f.kind||f.purpose))return []
 return rows.filter(p=>(!place||[p.locality,p.city].some(v=>String(v||'').toLowerCase().includes(place)))&&
 (!f.kind||p.kind.toLowerCase().includes(String(f.kind).toLowerCase()))&&(!f.purpose||p.purpose===f.purpose)&&
 (!(min||max)||p.price>0&&p.price>=min&&(!max||p.price<=max)))
 .sort((a,b)=>(a.price||Infinity)-(b.price||Infinity)).slice(0,5)
}
let ready
export async function mount(anchor,rows){
 if(!anchor)return
 try{
  ready??=fetch('https://jameenghar-ai.jameenghar-co.workers.dev/ready',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)}).then(r=>r.json())
  if((await ready).version!=='jg1')return
 }catch{return}
 if(!anchor||anchor.previousElementSibling?.classList.contains('jg-ai'))return
 const panel=document.createElement('details')
 panel.className='jg-ai'
 panel.style.cssText='margin:16px 0;background:#f6f8fb;color:#172944;border:1px solid #ccd5e2;padding:15px;border-radius:14px;text-align:left;font:15px/1.5 system-ui'
 panel.innerHTML='<summary style="cursor:pointer;font-weight:650">✦ JameenGhar AI · '+(rows?'Find a property':'Drafts & enquiries')+'</summary><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><select aria-label="Task" style="width:auto;max-width:100%"></select><select aria-label="Language" style="width:auto"><option value="hi">हिन्दी</option><option value="en">English</option></select></div><textarea aria-label="Property details" maxlength="450" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #bbc7d5;border-radius:8px" rows="3"></textarea><small style="display:block">Only this text goes to Cloudflare AI. Omit names, contacts and private details. Review results before use. ग्राहक को जवाब अपने आप नहीं जाएगा।</small><button type="button" style="margin:10px 0;width:auto;background:#193454;color:white;border:0;border-radius:8px;padding:10px 20px;cursor:pointer">Ask AI</button><div role="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></div>'
 const [mode,lang]=panel.querySelectorAll('select'),box=panel.querySelector('textarea'),btn=panel.querySelector('button'),out=panel.querySelector('[role=status]')
 const choices=rows?[['search','Search & suggestions','Flat in Jaipur under 50 lakh'],['chat','Ask a question','घर देखने से पहले क्या पूछें?']]:[['lead','Analyse enquiry','Buyer wants a 2 BHK in Jaipur within 3 months'],['reply','Draft a reply','Can I view the flat on Sunday?'],['description','Write listing','2 BHK, 950 sq ft, Jaipur, balcony'],['chat','Ask a question','How to prepare for a visit?']]
 for(const [key,label] of choices)mode.add(new Option(label,key))
 mode.onchange=()=>{box.placeholder=choices[mode.selectedIndex][2];out.replaceChildren();box.value=''}
 mode.onchange()
 btn.onclick=async()=>{
  const input=box.value.trim(),task=mode.value
  if(!input||/@|https?:|(?:\d[\s()+.-]*){10}/i.test(input)){out.textContent='Enter property details without contact information.';return}
  btn.disabled=mode.disabled=lang.disabled=box.disabled=true
  out.textContent='Working…'
  try{
   let answer,local=false
   try{
   const r=await fetch('https://jameenghar-ai.jameenghar-co.workers.dev/ask',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({input,task,lang:lang.value}),signal:AbortSignal.timeout(20000)})
   if(!r.ok)throw Error()
   answer=(await r.json()).answer
   }catch(e){if(task!=='search')throw e;local=true}
   let f
   if(task!=='search'){out.textContent=answer;return}
   try{f=JSON.parse(answer.match(/\{[^{}]*\}/)[0])}catch{f=localFilters(input,rows());local=true}
   const hits=match(rows(),f)
   out.textContent=[local?"Basic search · Check filters":"",f.place,f.kind,f.purpose,+f.min?'From ₹'+f.min:'',+f.max?'Up to ₹'+f.max:''].filter(Boolean).join(' · ')+'\n'+(hits.length?'Matching listings':'No matches in loaded listings. Try the filters below.')
   for(const p of hits){
    const a=document.createElement('a')
    a.href='/?property='+encodeURIComponent(p.id)+'#properties'
    a.style.cssText='display:block;padding:10px 0;color:#174d82;text-decoration:underline'
    a.textContent=[p.kind,p.locality||p.city,p.purpose,p.price?'₹'+p.price.toLocaleString('en-IN'):'Ask for price'].join(' · ')
    out.append(a)
   }
  }catch{out.textContent='AI अभी उपलब्ध नहीं है। Please use the regular tools or try again later.'}
  finally{btn.disabled=mode.disabled=lang.disabled=box.disabled=false}
 }
 anchor.before(panel)
}
if(typeof document!=='undefined')for(const id of ['ownerFollowupPanel','consultantFollowupPanel','consultantCreateLeadPanel','sellerView'])mount(document.getElementById(id))
