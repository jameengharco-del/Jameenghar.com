export function issue(code){
 const denied='माइक की अनुमति बंद है। साइट सेटिंग में Microphone → Allow चुनें। Mac पर System Settings → Privacy & Security → Microphone में ब्राउज़र जाँचें।'
 const missing='माइक नहीं मिला। Sound → Input में सही माइक्रोफ़ोन चुनें या Voice file इस्तेमाल करें।'
 const silent='आवाज़ नहीं मिली। Speak दबाकर “सुन रहा हूँ” दिखने पर बोलें और Stop दबाएँ।'
 const errors={
 'not-allowed':denied,NotAllowedError:denied,SecurityError:denied,
 'audio-capture':missing,NotFoundError:missing,DevicesNotFoundError:missing,
 NotReadableError:'माइक चालू नहीं हुआ। दूसरी कॉल बंद करके फिर कोशिश करें।',
 'no-speech':silent,empty:silent,422:silent,
 network:'ब्राउज़र की वॉइस सेवा नहीं जुड़ी। Speak विकल्प आज़माएँ।',
 'service-not-allowed':'ब्राउज़र की वॉइस सेवा उपलब्ध नहीं है। Speak चुनें।',
 'language-not-supported':'चुनी हुई भाषा इस ब्राउज़र में उपलब्ध नहीं है। Speak चुनें।',
 aborted:'वॉइस कमांड रद्द हुई।',AbortError:'वॉइस कमांड रद्द हुई।',
 401:'Owner के तौर पर फिर लॉगिन करें।',403:'सत्यापित Owner लॉगिन आवश्यक है।',
 429:'कृपया एक मिनट बाद कोशिश करें या Browser voice चुनें।',
 503:'वॉइस सेवा उपलब्ध नहीं है। Browser voice या कीबोर्ड डिक्टेशन चुनें।',
 TimeoutError:'समय पूरा हुआ। नेटवर्क जाँचें या Browser voice चुनें।',
 TypeError:'कनेक्शन नहीं हुआ। इंटरनेट जाँचें या Browser voice चुनें।',
 format:'12 सेकंड तक की छोटी ऑडियो फ़ाइल चुनें। WAV, MP3, WebM या M4A आज़माएँ।',
 unsupported:'यहाँ रिकॉर्डिंग उपलब्ध नहीं है। Chrome में खोलें या Voice file चुनें।',
 busy:'पहले चल रहा काम पूरा होने दें।'
 }
 return errors[code]||'आवाज़ समझ नहीं आई ('+code+')। दूसरा वॉइस विकल्प आज़माएँ।'
}
export function wave(samples){
 const size=samples.length*2
 if(size<8000)throw Error('empty')
 if(size>384000)throw Error('format')
 const view=new DataView(new ArrayBuffer(44+size))
 for(const [off,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let i=0;i<s.length;i++)view.setUint8(off+i,s.charCodeAt(i))
 for(const [off,n] of [[4,36+size],[16,16],[24,16000],[28,32000],[40,size]])view.setUint32(off,n,true)
 for(const [off,n] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(off,n,true)
 let peak=0
 samples.forEach((s,i)=>{peak=Math.max(peak,Math.abs(s));view.setInt16(44+2*i,Math.max(-1,Math.min(1,s))*32767,true)})
 if(peak<.003)throw Error('empty')
 return view.buffer
}
async function wavFile(blob){
 if(!blob?.size||blob.size>3000000)throw Error('format')
 const C=window.OfflineAudioContext||window.webkitOfflineAudioContext
 if(!C)throw Error('unsupported')
 const data=await new C(1,1,16000).decodeAudioData(await blob.arrayBuffer()).catch(()=>{throw Error('format')})
 if(data.duration>12)throw Error('format')
 const ctx=new C(1,Math.round(data.duration*16000),16000)
 const src=ctx.createBufferSource()
 src.buffer=data;src.connect(ctx.destination);src.start()
 return wave((await ctx.startRendering()).getChannelData(0))
}
export function inputVoice($,onCommand,hooks={}){
 const mic=$('#mic'),native=$('#nativeMic'),file=$('#voiceFile'),note=$('#notice')
 let session
 const notice='यह आवाज़ (अधिकतम 12 सेकंड) लिखने के लिए Cloudflare AI को भेजी जाएगी। निजी जानकारी न बोलें। जारी रखें?'
 const test=document.createElement('button')
 test.textContent='Test voice'
 test.type='button'
 const details=file.closest?.('details')
 if(details){
  details.append(test)
  const state=document.createElement('small')
  state.style.display='block';details.append(state)
  details.addEventListener('toggle',async()=>{
   if(!details.open)return
   try{
    const permission=await navigator.permissions.query({name:'microphone'})
    state.textContent='Microphone · '+permission.state+(permission.state==='denied'?' · '+issue('NotAllowedError'):'')
   }catch{state.textContent='Microphone · Check site settings'}
  })
 }
 test.onclick=async()=>{
  if(session||hooks.busy?.())return
  const s=start()
  s.lang='en';s.test=true
  say('Testing with sample audio · Mic off')
  try{
   const r=await fetch('/office-voice-sample.txt',{credentials:'omit'})
   if(!r.ok)throw Error('format')
   const bytes=Uint8Array.from(atob((await r.text()).trim()),c=>c.charCodeAt(0))
   await send(s,new Blob([bytes],{type:'audio/wav'}))
  }catch(e){fail(s,e)}
 }
 const language=()=>$('select').value
 const say=t=>{note.textContent=t}
 function end(s){
  clearInterval(s.monitor);s.context?.close().catch(()=>{});s.context=null
  clearTimeout(s.timer)
  s.stream?.getTracks().forEach(t=>t.stop())
  if(session!==s)return
  session=null;mic.textContent='🎙 Speak';native.textContent='Browser voice'
  file.value='';file.disabled=false
 }
 function fail(s,e){
  if(s!==session)return
  hooks.failed?.();end(s);say(issue(typeof e==='string'?e:e?.name==='Error'?e.message:e?.name||'unknown'))
 }
 function start(){
  const s=session={lang:language(),abort:new AbortController()}
  file.disabled=true
  return s
 }
 function cancel(){
  const s=session
  if(!s)return
  end(s);s.abort.abort();s.engine?.abort()
  if(s.rec?.state==='recording')s.rec.stop()
  hooks.failed?.();say(issue('aborted'))
 }
 function deliver(s,text){
  if(s!==session)return
  end(s)
  if(!text?.trim()){say(issue('empty'));return}
  if(s.test){say('Voice test · Mic off · '+text);hooks.sample?.(text);return}
  if($('#run').disabled){$('#cmdVoice').value=text;say(issue('busy'));return}
  onCommand(text.trim())
 }
 async function send(s,blob){
  if(s!==session)return
  clearInterval(s.monitor);s.context?.close().catch(()=>{});s.context=null
  clearTimeout(s.timer)
  s.stream?.getTracks().forEach(t=>t.stop())
  mic.textContent='Cancel';say('आवाज़ को लिख रहा हूँ…')
  try{
   const body=await wavFile(blob)
   const {getAuth}=await import('https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js')
   const token=await getAuth().currentUser?.getIdToken()
   if(!token)throw Error('401')
   if(session!==s)return
   s.timer=setTimeout(()=>{s.abort.abort();fail(s,'TimeoutError')},22000)
   const r=await fetch('https://jameenghar-ai.jameenghar-co.workers.dev/voice?lang='+s.lang,{method:'POST',headers:{'Content-Type':'audio/wav',Authorization:'Bearer '+token},body,signal:s.abort.signal,credentials:'omit',referrerPolicy:'no-referrer'})
   if(!r.ok)throw Error(String(r.status))
   deliver(s,(await r.json()).text)
  }catch(e){fail(s,e)}
 }
 file.onchange=()=>{
  const b=file.files?.[0]
  if(session||hooks.busy?.()||!b||!confirm(notice)){file.value='';return}
  send(start(),b)
 }
 mic.onclick=()=>capture(false)
 async function capture(handsFree){
  if(session?.rec?.state==='recording'){session.rec.stop();return}
  if(session){cancel();return}
  if(!handsFree&&hooks.busy?.())return
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){hooks.failed?.();say(issue('unsupported'));return}
  if(!handsFree&&!confirm(notice))return
  const s=start(),chunks=[]
  say('माइक की अनुमति दें…');mic.textContent='Cancel'
  try{
   s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
   if(session!==s){end(s);return}
   const rec=s.rec=new MediaRecorder(s.stream)
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   rec.onstop=()=>send(s,new Blob(chunks,{type:rec.mimeType}))
   rec.onerror=e=>fail(s,e.error)
   rec.start()
   try{
    const ac=s.context=new AudioContext()
    const node=ac.createAnalyser();node.fftSize=2048
    ac.createMediaStreamSource(s.stream).connect(node)
    const buf=new Float32Array(node.fftSize)
    let last=0,hits=0
    s.monitor=setInterval(()=>{
     if(session!==s||rec.state!=='recording')return
     node.getFloatTimeDomainData(buf)
     let energy=0
     for(const sample of buf)energy+=sample*sample
     if(energy/buf.length>0.00014){hits++;last=performance.now()}
     if(hits>=3&&performance.now()-last>1050)rec.stop()
    },75)
   }catch{/* Stop and time limit remain available. */}
   say('सुन रहा हूँ… बोलकर एक पल रुकें।');mic.textContent='Stop'
   s.timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},10000)
  }catch(e){fail(s,e)}
 }
 native.onclick=()=>{
  if(session){cancel();return}
  const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
  if(hooks.busy?.())return
  if(!Engine){say('Browser voice उपलब्ध नहीं। Speak चुनें।');return}
  if(!confirm('Your browser may send audio to its speech service. Start one command?'))return
  const s=start()
  try{
   const r=s.engine=new Engine()
   r.lang=s.lang==='en'?'en-IN':'hi-IN'
   r.onresult=e=>deliver(s,e.results[0][0].transcript)
   r.onerror=e=>fail(s,e.error)
   r.onend=()=>fail(s,'no-speech')
   r.start();native.textContent='Cancel';say('सुन रहा हूँ…')
   s.timer=setTimeout(cancel,15000)
  }catch(e){fail(s,e)}
 }
 const hide=()=>{if(document.hidden)cancel()}
 document.addEventListener('visibilitychange',hide)
 window.addEventListener('pagehide',cancel)
 window.addEventListener('hashchange',cancel)
 const dispose=()=>{cancel();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cancel);window.removeEventListener('hashchange',cancel)}
 return Object.assign(dispose,{cancel,active:()=>!!session,next:()=>capture(true)})
}