import {roles,tasks,work} from './office-core.js?v=hq1'
import {floor} from './office-floor.js?v=hq1'
import {respond} from './office-dialogue.js?v=mix1'
import {voice,health,construction} from './office-tools.js?v=mix1'
export function mountOffice(host,getRows,getProperties){
 const shell=document.createElement('div');host.replaceChildren(shell)
 const root=shell.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 :host{display:block;min-width:0;margin:12px 0;container-type:inline-size;color:#edf3ff;text-align:left;font:15px/1.5 system-ui}
 *{box-sizing:border-box}main{padding:clamp(12px,3cqw,28px);border-radius:22px;background:radial-gradient(ellipse at top left,#20344b,#101624 70%);box-shadow:0 12px 30px #10223824}
 header,.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}h2{margin:0;font-size:23px}small{font-size:12px;color:#bdccdf}button,textarea,select{font:inherit;color:inherit;background:#222f43;border:1px solid #43526a;border-radius:12px;padding:9px 13px;cursor:pointer}
 button:hover,button[aria-pressed=true]{border-color:#ffc18b;background:#314054}button:disabled{opacity:.55;cursor:wait}
 .layout{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(285px,1fr);gap:16px;margin:20px 0 0}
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
 @container(max-width:800px){.layout{grid-template-columns:1fr}#grid button{padding:9px 4px;gap:3px}i{height:40px;width:40px;font-size:24px}#log{height:190px}}
 #grid{grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:5px}
 #grid button{font-size:12px;padding:7px 2px;gap:2px;border-radius:9px}
 #grid small{display:none}#grid i{height:24px;width:24px;font-size:16px}
 #floor{width:100%;display:block;border-radius:14px;margin:0 0 10px;cursor:pointer}
 #log{height:205px}.row button{font-size:13px;padding:8px 10px}
 #meeting{color:#ffdaa9}#jobs article{max-height:520px;overflow:auto}
 </style><main><header><div><small>JAMEENGHAR   /   OWNER</small><h2>AI Office</h2></div><button id="meeting">Team meeting</button></header>
 <div class="layout"><div><canvas id="floor" aria-label="3D office · select a desk or use the agent buttons"></canvas><div id="grid"></div><br><small>एक एजेंट चुनें या Team meeting में सभी को एक ही सवाल दें। हर जवाब एक ही Cloudflare AI मॉडल से आता है। Run task आपके डैशबोर्ड में काम करता है।</small>
 <br><br><label>Output language <select><option value="mix">Hinglish</option><option value="hi">हिन्दी</option><option value="en">English</option></select></label></div>
 <div class="chat"><div class="row"><strong id="title"></strong><button id="reset">Clear chat</button></div>
 <div class="row" style="margin-top:10px"><button id="talk" style="font-weight:700;background:#21635d;color:white">🎙 Talk 1:1</button><button id="soundTest">Test speaker</button></div>
 <small>Talk 1:1 · जवाब के बाद माइक फिर खुलेगा। रोकने के लिए End call दबाएँ।</small>
 <div id="log" role="log" aria-live="polite"></div>
 <small>Chat sends your question and recent context to Cloudflare AI. No customer details. Session only. Meeting chat uses one shared AI response.</small>
 <textarea id="cmdVoice" maxlength="250" rows="3" aria-label="Office message" placeholder="आज की लीड रिपोर्ट और साइट विज़िट दिखाओ"></textarea>
 <div class="row"><button id="ask">Ask AI →</button><button id="run">Run task</button></div>
 <div class="row"><button id="mic">🎙 Speak</button><button id="listen">Listen</button><button id="today">Daily briefing</button></div>
 <details style="margin:9px 0"><summary style="cursor:pointer">Voice options · माइक की मदद</summary>
 <small>Speak → बोलें और एक पल रुकें। Browser voice uses your browser’s speech service. Voice file uses Cloudflare AI (12 seconds max). No customer details.</small>
 <div class="row"><button id="nativeMic">Browser voice</button><label>Voice file <input aria-label="Voice file" id="voiceFile" style="max-width:100%" type="file" accept="audio/*"></label></div></details>
 <small id="notice" role="status"></small>
 <div class="row"><button id="save">Save prompt</button><button id="recall">Recall</button><button id="forget">Forget</button></div>
 </div></div></main><div id="desk" style="margin:14px 0;color:#162d46"><strong>Task board · This session</strong> <button id="clean" style="color:white">Clear completed</button><div id="jobs"></div></div>`
 const $=q=>root.querySelector(q),box=$('textarea'),log=$('#log'),note=$('#notice'),jobs=$('#jobs')
 let current=0,alive=true,stopVoice
 const memories=roles.concat([null]).map(()=>({}))
 const chats=Array.from({length:roles.length+1},()=>[]),inputs=Array(roles.length+1).fill(''),buttons=[]
 let recentText=''
 const language=$('select')
 try{const saved=localStorage.getItem('jg-office-language');if(['mix','hi','en'].includes(saved))language.value=saved}catch{}
 const room=floor($('#floor'),n=>buttons[n]?.click())
 import('./office-automation.js').then(m=>{if(alive)m.controls($('#desk'),box)}).catch(()=>{note.textContent='Automation settings unavailable.'})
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
 stopVoice?.stop()
 room.set(n);inputs[current]=box.value;current=n;recentText=chats[n].at(-1)?.[1]||'';box.value=inputs[n]
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)))
 $('#title').textContent=n===roles.length?'Team meeting':roles[n][0];note.textContent='';draw()
 }
 roles.forEach(([name,desc,,icon,color],idx)=>{
 const b=document.createElement('button');b.innerHTML='<i></i><strong></strong><small></small>';b.style.setProperty('--c',color)
 b.children[0].textContent=icon;b.children[1].textContent=name;b.children[2].textContent=desc;b.onclick=()=>select(idx);buttons.push(b);$('#grid').append(b)
 })
 buttons.push($('#meeting'));buttons[roles.length].onclick=()=>select(roles.length);select(0)
 async function chatTurn(q,valid){
 const n=current,history=chats[n],name=roles[n]?.[0]||'Team'
 q=q.slice(0,250)
 history.push(['You',q]);draw()
 const memory={...memories[n]}
 let reply
 try{reply=await respond(q,n,memory,language.value,getRows,getProperties,{health,construction})}
 catch{reply=language.value!=='en'?'मुझे अभी जानकारी नहीं मिली। कृपया फिर से पूछिए।':'I could not load that information. Please ask again.'}
 if(!alive||!valid()||current!==n)return ''
 memories[n]={...memory,last:reply}
 history.push([name,reply]);if(history.length>60)history.splice(0,history.length-60)
 recentText=reply;draw()
 if(/Verified results|Run task/.test(reply))box.value=q
 return reply
 }
 stopVoice=voice($,chatTurn,()=>recentText,()=>current)
 language.onchange=()=>{stopVoice.stop();try{localStorage.setItem('jg-office-language',language.value)}catch{}}
 $('#today').onclick=()=>{select(0);box.value='आज की लीड रिपोर्ट, कर्मचारी और साइट विज़िट';$('#run').click()}
 $('#reset').onclick=()=>{stopVoice.stop();memories[current]={};recentText='';chats[current]=[];box.value='';note.textContent='';draw()}
 $('#save').onclick=()=>{if(box.value.trim()&&confirm('Store this prompt on this browser? Exclude private details.')){localStorage.setItem(key+current,box.value);note.textContent='Prompt saved on this browser.'}}
 $('#recall').onclick=()=>{box.value=localStorage.getItem(key+current)||''}
 $('#forget').onclick=()=>{localStorage.removeItem(key+current);note.textContent='Saved prompt removed.'}
 $('#clean').onclick=()=>jobs.querySelectorAll('[data-done]').forEach(e=>e.remove())
 $('#run').onclick=async()=>{
 stopVoice.stop()
 const q=box.value.trim(),team=tasks(q,current),btn=$('#run')
 btn.disabled=true;room.set(current,team)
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
 if([2,3,6].includes(id)){listing??=getProperties();await listing}
 const result=id===7?await health():id===9?await construction():work(id,q,rows,[2,3,6].includes(id)?await listing:[])
 if(!rows&&![2,3,6,7,8,9].includes(id))failed=true
 item.append(document.createTextNode('\n'+result))
 }catch{failed=true;item.append(document.createTextNode(' · Data unavailable. Retry.'))}
 }
 update(failed?'Check results':'Ready for review')
 job.append(done);recentText=job.innerText
 }finally{btn.disabled=false;if(alive){room.set(current);job.scrollIntoView({block:'nearest'})}}
 }
 $('#ask').onclick=async()=>{
 stopVoice.stop()
 const q=box.value.trim()
 if(!q||/@|https?:|(?:\d[\s()+.-]*){10}/i.test(q)){note.textContent='Enter a task without contact details.';return}
 const controls=[...buttons,$('#talk'),$('#run'),$('#mic'),$('#today'),$('#ask'),$('#reset'),language]
 controls.forEach(b=>b.disabled=true);box.value='';note.textContent=$('#title').textContent+' …'
 try{await chatTurn(q,()=>alive)}
 finally{note.textContent='';controls.forEach(b=>b.disabled=false)}
 }
 return ()=>{alive=false;stopVoice();room.stop();shell.remove()}
}