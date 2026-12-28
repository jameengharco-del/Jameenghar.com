import {roles,tasks,work} from './office-core.js'
export function mountOffice(host,getRows,getProperties){
 const shell=document.createElement('div');host.replaceChildren(shell)
 const root=shell.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 :host{display:block;min-width:0;margin:12px 0;container-type:inline-size;color:#edf3ff;text-align:left;font:15px/1.5 system-ui}
 *{box-sizing:border-box}main{padding:clamp(12px,3cqw,28px);border-radius:22px;background:radial-gradient(ellipse at top left,#20344b,#101624 70%);box-shadow:0 12px 30px #10223824}
 header,.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}h2{margin:0;font-size:23px}small{font-size:12px;color:#bdccdf}button,textarea,select{font:inherit;color:inherit;background:#222f43;border:1px solid #43526a;border-radius:12px;padding:9px 13px;cursor:pointer}
 button:hover,button[aria-pressed=true]{border-color:#ffc18b;background:#314054}button:disabled{opacity:.55;cursor:wait}
 .layout{display:grid;grid-template-columns:1fr 1.15fr;gap:16px;margin:20px 0 0}
 #grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-content:start}
 #grid button{padding:16px 4px;display:grid;justify-items:center;gap:6px;min-width:0;overflow-wrap:anywhere}
 #grid button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #ffc18b}
 i{display:grid;place-items:center;height:58px;width:58px;border-radius:50%;background:var(--c);font:32px system-ui;color:#101728;box-shadow:0 0 24px color-mix(in srgb,var(--c) 18%,transparent)}
 .chat{min-width:0;background:#0d1522;border:1px solid #344256;border-radius:16px;padding:14px}
 #log{height:280px;overflow:auto;margin:10px 0;scrollbar-width:thin}
 p{padding:10px 13px;background:#1d2c41;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;margin:0 12px 10px 0;font-size:14px}
 p.you{background:#234745;margin:0 0 10px 16px}p b{display:block;font-size:12px;color:#fad0a6;margin-bottom:4px}
 textarea{display:block;cursor:text;width:100%;resize:vertical;margin:9px 0;background:#141f30}textarea::placeholder{color:#acbbcd}#ask{background:#ffd09d;color:#112036;font-weight:bold}
 #notice{color:#ffdaae;display:block;margin-top:7px}#desk{color:#182d47}select{max-width:100%}
 @container(max-width:680px){.layout{grid-template-columns:1fr}#grid button{padding:9px 4px;gap:3px}i{height:40px;width:40px;font-size:24px}#log{height:190px}}
 </style><main><header><div><small>JAMEENGHAR   /   OWNER</small><h2>AI Office</h2></div><button id="meeting">Team meeting</button></header>
 <div class="layout"><div><div id="grid"></div><br><small>एक एजेंट चुनें या Team meeting में सभी को एक ही सवाल दें। हर जवाब एक ही Cloudflare AI मॉडल से आता है। Run task आपके डैशबोर्ड में काम करता है।</small>
 <br><br><label>Output language <select><option value="hi">हिन्दी</option><option value="en">English</option></select></label></div>
 <div class="chat"><div class="row"><strong id="title"></strong><button id="reset">Clear chat</button></div>
 <div id="log" role="log" aria-live="polite"></div>
 <small>Chat sends your question and recent context to Cloudflare AI. No customer details. Session only. Meeting uses up to 6 requests.</small>
 <textarea maxlength="250" rows="3" aria-label="Office message" placeholder="आज की लीड रिपोर्ट और साइट विज़िट दिखाओ"></textarea>
 <div class="row"><button id="ask">Ask AI →</button><button id="run">Run task</button></div>
 <small id="notice" role="status"></small>
 <div class="row"><button id="save">Save prompt</button><button id="recall">Recall</button><button id="forget">Forget</button></div>
 </div></div></main><div id="desk" style="margin:14px 0;color:#162d46"><strong>Task board · This session</strong> <button id="clean" style="color:white">Clear completed</button><div id="jobs"></div></div>`
 const $=q=>root.querySelector(q),box=$('textarea'),log=$('#log'),note=$('#notice'),jobs=$('#jobs')
 let current=0,alive=true
 const chats=Array.from({length:7},()=>[]),inputs=Array(7).fill(''),buttons=[]
 const key='jg-office-prompt:'
 function draw(){
 log.replaceChildren()
 const history=chats[current]
 for(const [who,msg] of history.length?history:[['Office','काम बताइए। Ask AI से चर्चा करें। CRM रिपोर्ट, फ़ॉलो-अप, प्रॉपर्टी मिलान या विज़िट सूची के लिए Run task चुनें।']]){
 const p=document.createElement('p'),b=document.createElement('b');b.textContent=who;if(who==='You')p.className='you'
 p.append(b,document.createTextNode(msg));log.append(p)
 }
 log.scrollTop=log.scrollHeight
 }
 function select(n){
 inputs[current]=box.value;current=n;box.value=inputs[n]
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)))
 $('#title').textContent=n===6?'Team meeting':roles[n][0];note.textContent='';draw()
 }
 roles.forEach(([name,desc,,icon,color],idx)=>{
 const b=document.createElement('button');b.innerHTML='<i></i><strong></strong><small></small>';b.style.setProperty('--c',color)
 b.children[0].textContent=icon;b.children[1].textContent=name;b.children[2].textContent=desc;b.onclick=()=>select(idx);buttons.push(b);$('#grid').append(b)
 })
 buttons.push($('#meeting'));buttons[6].onclick=()=>select(6);select(0)
 $('#reset').onclick=()=>{chats[current]=[];box.value='';note.textContent='';draw()}
 $('#save').onclick=()=>{if(box.value.trim()&&confirm('Store this prompt on this browser? Exclude private details.')){localStorage.setItem(key+current,box.value);note.textContent='Prompt saved on this browser.'}}
 $('#recall').onclick=()=>{box.value=localStorage.getItem(key+current)||''}
 $('#forget').onclick=()=>{localStorage.removeItem(key+current);note.textContent='Saved prompt removed.'}
 $('#clean').onclick=()=>jobs.querySelectorAll('[data-done]').forEach(e=>e.remove())
 $('#run').onclick=async()=>{
 const q=box.value.trim(),team=tasks(q,current),btn=$('#run')
 btn.disabled=true
 const job=document.createElement('article')
 job.style.cssText='margin:12px 0;padding:16px;border:1px solid #cbd6e1;border-radius:14px;background:white;white-space:pre-wrap;overflow-wrap:anywhere'
 jobs.prepend(job)
 const heading=document.createElement('strong');job.append(heading)
 const update=t=>heading.textContent=new Date().toLocaleTimeString('en-IN')+' · '+t+' · '+(q||$('#title').textContent)
 update('Working')
 const done=document.createElement('button')
 done.style.cssText='color:white;margin-top:8px'
 done.textContent='Mark reviewed'
 done.onclick=()=>{job.dataset.done='yes';update('Reviewed');done.remove()}
 let failed=false
 try{
 const rows=getRows()
 let listing
 for(const id of team){
 if(!alive)return
 const item=document.createElement('div');item.style.cssText='border-top:1px solid #dde3ee;margin-top:12px;padding-top:10px'
 job.append(item)
 const title=document.createElement('b');title.textContent=roles[id][0];item.append(title)
 try{
 if(id===2||id===3){listing??=getProperties();await listing}
 const result=work(id,q,rows,id===2||id===3?await listing:[])
 if(!rows&&![2,3].includes(id))failed=true
 item.append(document.createTextNode('\\n'+result))
 }catch{failed=true;item.append(document.createTextNode(' · Data unavailable. Retry.'))}
 }
 update(failed?'Check results':'Ready for review')
 job.append(done)
 }finally{btn.disabled=false;if(alive)job.scrollIntoView({block:'nearest'})}
 }
 $('#ask').onclick=async()=>{
 const q=box.value.trim()
 if(!q||/@|https?:|(?:\d[\s()+.-]*){10}/i.test(q)){note.textContent='Enter a task without contact details.';return}
 const n=current,history=chats[n],previous=history.slice(-7).filter(s=>s[0]==='You').slice(-1).concat(history.slice(-1)).map(s=>s[1].slice(0,65)).join(' / ')
 const controls=[...buttons,$('#ask'),$('#reset'),$('select')]
 controls.forEach(b=>b.disabled=true);box.value='';history.push(['You',q]);draw()
 try{
 for(const [name,,instruction] of n===6?roles:[roles[n]]){
 if(!alive)break
 note.textContent=name+' …'
 const prefix='JameenGhar '+name+'. '+instruction+' Draft only. '
 const input=prefix+q+(previous?' | Prior: '+previous:'').slice(0,450-prefix.length-q.length)
 try{
 const r=await fetch('https://jameenghar-ai.jameenghar-co.workers.dev/ask',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({task:'chat',lang:$('select').value,input}),signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw Error()
 const {answer}=await r.json();if(!answer)throw Error()
 history.push([name,answer])
 }catch{history.push([name,'AI unavailable. Try again later. Local tasks still work.']);break}
 if(history.length>60)history.splice(0,history.length-60)
 draw()
 }
 }finally{draw();note.textContent='Drafts only · Check facts before use.';controls.forEach(b=>b.disabled=false)}
 }
 return ()=>{alive=false;shell.remove()}
}