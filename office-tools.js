import {inputVoice} from './office-speech.js?v=call1'
import {totals} from './khata-core.js'
export async function construction(){
 const [auth,fs]=await Promise.all(['auth','firestore'].map(n=>import('https://www.gstatic.com/firebasejs/12.5.0/firebase-'+n+'.js')))
 const user=auth.getAuth().currentUser
 if(!user?.emailVerified)return 'Site Khata requires a verified owner email.'
 const db=fs.getFirestore(),sites=await fs.getDocs(fs.query(fs.collection(db,'constructionKhatas',user.uid,'sites'),fs.limit(6)))
 if(sites.empty)return 'No sites in your Site Khata.'
 const fmt=n=>'₹'+(n/100).toLocaleString('en-IN')
 const summary=await Promise.all(sites.docs.slice(0,5).map(async site=>{
 const snap=await fs.getDocs(fs.query(fs.collection(site.ref,'entries'),fs.limit(101)))
 if(snap.size>100)return site.data().name+' · See Site Khata for full report (over 100 entries).'
 const t=totals(snap.docs.map(d=>d.data()),site.data().budget)
 return site.data().name+' · Expense '+fmt(t.amount)+' · Paid '+fmt(t.paid)+' · Pending '+fmt(t.pending)+(t.remaining===null?'':' · Budget left '+fmt(t.remaining))
 }))
 return (sites.size>5?'First 5 sites\n':'')+summary.join('\n')
}
export async function health(){
 return (await Promise.all(['/','/crm.html','/construction-khata.html','https://jameenghar-ai.jameenghar-co.workers.dev/ready'].map(async path=>{
 const start=performance.now(),ai=path.startsWith('https')
 try{
 const r=await fetch(path,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6500)})
 const ok=r.ok&&(ai?(await r.json()).version==='jg1':(r.headers.get('content-type')||'').includes('text/html'))
 return (ai?'AI service':path)+' · '+(ok?'OK':'Check response')+' · '+Math.round(performance.now()-start)+' ms'
 }catch{return path+' · Unreachable'}
 }))).join('\n')
}
export function chooseVoice(voices,lang,index=0){
 const matches=voices.filter(v=>v.localService&&v.lang.toLowerCase().split(/[-_]/)[0]===lang)
 const india=matches.filter(v=>/[-_]IN$/i.test(v.lang))
 const pool=india.length?india:matches
 return pool[index%pool.length]
}
export function voice($,onCommand,getText,agent){
 const synth=window.speechSynthesis,note=$('#notice'),talk=$('#talk'),listen=$('#listen'),title=$('#title')
 let calling=false,reading=false,thinking=false,epoch=0,timer,resetAudio,turns=0,utterance
 const hi=()=>$('select').value==='hi'
 const status=t=>{note.textContent=t}
 const startLabel=()=>{talk.textContent=calling?'■ End call':'🎙 Talk 1:1';talk.setAttribute('aria-pressed',String(calling))}
 function stop(){
  ++epoch;calling=false;thinking=false;clearTimeout(timer)
  startLabel()
  if(reading){resetAudio?.(false);synth.cancel()}
  capture.cancel()
  status('')
 }
 const capture=inputVoice($,handle,{failed:()=>{calling=false;startLabel()},busy:()=>reading||thinking||calling,sample:()=>play(hi()?'नमस्ते! मेरी आवाज़ सुनाई दे रही है? आप मुझसे आज की रिपोर्ट पूछ सकते हैं।':'Hello. Can you hear me? Ask me for today’s report.')})
 async function play(text){
  if(!synth||!text){status('No speech output or reply available.');return false}
  const id=epoch,lang=$('select').value
  let v=chooseVoice(synth.getVoices(),lang,agent())
  if(!v){await new Promise(resolve=>setTimeout(resolve,450));v=chooseVoice(synth.getVoices(),lang,agent())}
  if(id!==epoch)return false
  if(!v){status(hi()?'हिंदी आवाज़ नहीं मिली। डिवाइस में Hindi voice जोड़ें या English चुनें।':'Install an English voice on this device.');return false}
  const words=text.replace(/https?:\/\/\S+/g,'').replace(/[*#_`•]/g,' ').replace(/\s+/g,' ').trim().slice(0,600)
  if(!words)return false
  return new Promise(resolve=>{
   let finished=false,timeout
   const u=utterance=new SpeechSynthesisUtterance(words)
   u.voice=v;u.lang=v.lang;u.rate=1;u.pitch=0.96+(agent()%4)*0.035;u.volume=1
   const done=resetAudio=(ok,why)=>{
    if(finished)return
    finished=true;reading=false;clearTimeout(timeout);utterance=null;listen.textContent='Listen'
    if(id===epoch)status(ok?'✓ '+title.textContent+' · '+v.name:(why||''))
    resolve(ok)
   }
   u.onstart=()=>{if(id===epoch)status('🔊 '+title.textContent+' · '+v.name)}
   u.onend=()=>done(true)
   u.onerror=e=>done(false,'Audio · '+e.error+' · Try Listen or check sound settings.')
   reading=true;listen.textContent='Stop audio'
   timeout=setTimeout(()=>{done(false,'Audio timeout · Try Listen');synth.cancel()},55000)
   try{synth.resume();synth.speak(u)}catch{done(false,'Audio unavailable')}
  })
 }
 async function speakThenWait(text,id){
  const ok=await play(text)
  if(id!==epoch)return
  if(!ok||!calling||turns>=8){calling=false;startLabel();return}
  timer=setTimeout(()=>{
   if(id===epoch&&calling&&!document.hidden&&talk.getClientRects().length)capture.next()
   else stop()
  },400)
 }
 async function handle(q){
  if(/^(stop|end call|bye|बंद करो|बंद करिए|बस|अलविदा|कॉल बंद करो)[।.! ]*$/i.test(q.trim())){stop();status('Call ended');return}
  const id=epoch
  turns++;thinking=true;status(title.textContent+' …')
  let reply
  try{reply=await onCommand(q,()=>id===epoch)}catch{reply=hi()?'अभी डेटा नहीं मिला। एक बार फिर पूछिए।':'I could not load that. Please try again.'}
  if(id!==epoch)return
  thinking=false
  await speakThenWait(reply,id)
 }
 talk.onclick=()=>{
  if(calling||reading||thinking||capture.active()){stop();status('Call ended');return}
  if(!confirm('Start a hands-free conversation? After each reply the microphone reopens for up to 10 seconds, up to 8 turns. Audio and general questions go to Cloudflare AI. Avoid private details. End call stops listening.'))return
  calling=true;turns=0;startLabel()
  speakThenWait(hi()?'नमस्ते! बताइए, आज किस काम से शुरू करें?':'Hello! What should we work on first?',epoch)
 }
 listen.onclick=()=>{
  if(reading||thinking||calling||capture.active()){stop();return}
  play(getText())
 }
 $('#soundTest').onclick=()=>{stop();play(hi()?'नमस्ते! मैं आपकी बात सुनने के लिए तैयार हूँ।':'Hello. I am ready to help.')}
 const hide=()=>{if(document.hidden)stop()}
 const observer=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting&&calling)stop()})
 observer.observe(talk)
 document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',stop);window.addEventListener('hashchange',stop)
 synth?.getVoices()
 return Object.assign(()=>{stop();capture();observer.disconnect();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop);window.removeEventListener('hashchange',stop)},{stop,busy:()=>calling||reading||thinking||capture.active()})
}