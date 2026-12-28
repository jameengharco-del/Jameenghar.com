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
export function voice($,onCommand,getText){
 const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
 const mic=$('#mic'),note=$('#notice'),speaker=window.speechSynthesis
 let rec,reading=false
 mic.onclick=()=>{
 if(rec){rec.stop();return}
 if(!Engine){note.textContent='Voice input unavailable. Use keyboard dictation or type.';return}
 if(!confirm('Start one voice command? Your browser may send audio to its speech service. Do not say private details.'))return
 const r=rec=new Engine()
 r.lang=$('select').value==='hi'?'hi-IN':'en-IN'
 r.onresult=e=>onCommand(e.results[0][0].transcript)
 r.onerror=()=>{note.textContent='Voice input unavailable. Check microphone access or type.'}
 r.onend=()=>{mic.textContent='🎙 Speak';rec=null}
 try{r.start();mic.textContent='Stop mic';note.textContent='Listening…'}catch{rec=null;note.textContent='Microphone unavailable.'}
 }
 $('#listen').onclick=()=>{
 if(reading){speaker.cancel();reading=false;$('#listen').textContent='Listen';return}
 const text=getText()
 const voices=speaker?.getVoices().filter(v=>v.localService)||[]
 const lang=$('select').value
 const v=voices.find(v=>v.lang.startsWith(lang))
 if(!v||!text){note.textContent='No local voice for this language. Select another language or read on screen.';return}
 const u=new SpeechSynthesisUtterance(text.slice(0,1500))
 u.voice=v;u.lang=v.lang;reading=true;$('#listen').textContent='Stop audio'
 u.onend=u.onerror=()=>{reading=false;$('#listen').textContent='Listen'}
 speaker.speak(u)
 }
 speaker?.getVoices()
 return ()=>{if(rec){rec.onresult=null;rec.abort()}if(reading)speaker.cancel()}
}