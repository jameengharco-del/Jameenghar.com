import {wave,issue,inputVoice} from '../office-speech.js'
import worker from '../cloudflare/property-ai/worker.js'
import assert from 'node:assert/strict'
import test from 'node:test'
const body=wave(new Float32Array(16000).fill(.1))
test('audio length and silence',()=>{
 assert.equal(body.byteLength,32044)
 assert.throws(()=>wave(new Float32Array(10000)),/empty/)
 assert.throws(()=>wave(new Float32Array(200000)),/format/)
 assert.notEqual(issue('network'),issue('not-allowed'))
})
test('private endpoint refuses missing credentials, non owners and malformed audio',async()=>{
 const real=global.fetch
 const run=(token,bytes=body)=>worker.fetch(new Request('https://example.com/voice?lang=hi',{method:'POST',headers:{Origin:'https://jameenghar.com','Content-Type':'audio/wav','Content-Length':String(bytes.byteLength),Authorization:'Bearer '+token},body:bytes}),{AI:{run:async(_,x)=>({text:x.language})}})
 const token='a'.repeat(120)
 try{
 assert.equal((await run('')).status,401)
 global.fetch=async()=>Response.json({users:[{localId:'other',emailVerified:true}]})
 assert.equal((await run(token)).status,403)
 global.fetch=async()=>Response.json({users:[{localId:'P46WrdzpVWVHVC4t6vqIOYcZfxC3',emailVerified:true}]})
 assert.equal((await run(token,new ArrayBuffer(9000))).status,400)
 assert.deepEqual(await (await run(token)).json(),{text:'hi'})
 }finally{global.fetch=real}
})
test('native recognition error, retry, successful transcript and end event',()=>{
 let engine,got
 const el={},$=k=>el[k]??={value:'hi'}
 global.document={createElement:()=>({}),addEventListener(){},removeEventListener(){}}
 global.window={addEventListener(){},removeEventListener(){},SpeechRecognition:class{constructor(){engine=this}start(){}abort(){}}}
 global.confirm=()=>true
 const stop=inputVoice($,text=>got=text)
 $('#nativeMic').onclick()
 engine.onerror({error:'network'});engine.onend()
 assert.equal($('#notice').textContent,issue('network'))
 $('#nativeMic').onclick();engine.onresult({results:[[{transcript:'आज की रिपोर्ट'}]]});engine.onend()
 assert.equal(got,'आज की रिपोर्ट');stop()
})