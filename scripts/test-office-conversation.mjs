import test from 'node:test'
import assert from 'node:assert/strict'
import {respond} from '../office-dialogue.js'
import {voice,chooseVoice} from '../office-tools.js'
const hindi={localService:true,lang:'hi-IN',name:'Lekha'}
test('Private lead answers use local CRM data and remember question',async()=>{
 const memory={},rows=()=>[{today:true,closed:false,due:true,late:true},{today:false,closed:true}]
 assert.match(await respond('आज कितनी लीड आई हैं?',0,memory,true,rows),/आज 1 लीड/)
 assert.match(await respond('हाँ',0,memory,true,rows),/1 फ़ॉलो-अप/)
 assert.equal(chooseVoice([{localService:false,lang:'hi-IN'},hindi],'hi'),hindi)
})
test('hands-free greeting, record, reply, re-arm, stop and isolate native speech',async()=>{
 const elements={},$=id=>elements[id]??={value:'hi',getClientRects:()=>[1],setAttribute(){}}
 const heard=[];let stopped=0,opened=0,rec
 const events={addEventListener(){},removeEventListener(){}}
 global.window={...events,speechSynthesis:{getVoices:()=>[hindi],resume(){},speak(u){heard.push(u);u.onstart()},cancel(){}}}
 global.SpeechSynthesisUtterance=class {constructor(s){this.text=s}}
 global.document={...events,createElement:()=>({})}
 global.IntersectionObserver=class{observe(){}disconnect(){}}
 global.confirm=()=>true
 global.MediaRecorder=window.MediaRecorder=class{constructor(){rec=this}start(){this.state='recording'}stop(){this.state='inactive';this.onstop()}}
 Object.defineProperty(global,'navigator',{value:{mediaDevices:{getUserMedia:async()=>{opened++;return {getTracks:()=>[{stop(){stopped++}}]}}}},configurable:true})
 const pause=()=>new Promise(r=>setTimeout(r,500))
 const dispose=voice($,async()=> 'नमस्ते',()=>'',()=>0)
 $('#talk').onclick()
 assert.equal(opened,0)
 assert.equal(heard.length,1)
 heard[0].onend();await pause()
 assert.equal(opened,1)
 $('#talk').onclick()
 assert.equal(stopped,1)
 assert.equal(rec.state,'inactive')
 let engine
 window.SpeechRecognition=class{constructor(){engine=this}start(){}}
 $('#nativeMic').onclick()
 engine.onresult({results:[[{transcript:'Hello'}]]});await pause()
 assert.equal(heard.at(-1).text,'नमस्ते')
 heard.at(-1).onend();await pause()
 assert.equal(opened,1)
 dispose()
})