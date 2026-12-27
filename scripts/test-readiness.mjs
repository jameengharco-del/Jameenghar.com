import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {providerRequest} from '../notifier/request.js';
import {encryptBackup,decryptBackup} from '../backup-crypto.js';
import {execFileSync} from 'node:child_process';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('provider deadline aborts a stalled request without retry',async t=>{
 let count=0;
 t.mock.method(globalThis,'fetch',(_,opts)=>new Promise((_,reject)=>{
  count++;opts.signal.addEventListener('abort',()=>reject(opts.signal.reason));
 }));
 await assert.rejects(providerRequest('https://example.org/test',{},15),{name:'AbortError'});
 assert.equal(count,1);
});
test('logs omit access data and preserve errors',async t=>{
 const logs=[];t.mock.method(console,'info',s=>logs.push(s));
 t.mock.method(globalThis,'fetch',async()=>Response.json({secret:1},{status:429}));
 const r=await providerRequest('https://example.org/private?key=secret',{body:'secret'});
 assert.equal(r.status,429);assert.equal((await r.json()).secret,1);
 assert.doesNotMatch(logs[0],/secret|private/);
});
test('owner-only export verifies encrypted server records before returning',async()=>{
 const script=read('private-core-backup.js').replace(/^import .*$/gm,'').replaceAll('export ','');
 const owner=read('firestore.rules').match(/function isAdmin\(\)[^}]+uid == "([^"]+)"/)[1];
 let calls=0;
 const factory=new Function('getDocsFromServer','encryptBackup','decryptBackup','collection','query','limit',script+';return encryptCoreBackup');
 const run=factory(async()=>{calls++;return {size:1,docs:[{id:"sample",data:()=>({amount:10})}]}},encryptBackup,decryptBackup,()=>{},()=>{},()=>{});
 const pass='synthetic passphrase';
 await assert.rejects(run({},'other',pass));assert.equal(calls,0);
 const file=await run({},owner,pass);assert.equal(calls,8);
 assert.equal((await decryptBackup(file,pass)).collections.leads[0].data.amount,10);
 await assert.rejects(decryptBackup(file,pass+'x'));
});
test('p95 nearest rank',()=>{
 const input=Array.from({length:20},(_,i)=>JSON.stringify({event:'provider_request',host:'example.org',elapsedMs:i+1,status:200})).join('\n');
 const output=execFileSync(process.execPath,['scripts/provider-p95.mjs'],{input});
 assert.equal(JSON.parse(output).p95Ms,19);
});
import {activate} from './release-guard.mjs';
import {mkdtempSync,realpathSync,symlinkSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('local release guard restores previous target after failed activation',()=>{
 const dir=mkdtempSync(join(tmpdir(),'jgh-'));
 try{
  const link=join(dir,'active'),a=join(dir,'a'),b=join(dir,'b');
  mkdirSync(a);mkdirSync(b);symlinkSync(a,link);
  let i=0;
  assert.throws(()=>activate(link,b,()=>{if(++i===2)throw Error('failed check')}));
  assert.equal(realpathSync(link),realpathSync(a));
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('offline OTLP output keeps only sanitized fields',()=>{
 const input=JSON.stringify({event:'provider_request',host:'example.org',startedMs:100,elapsedMs:12,status:200,token:'secret'});
 const json=execFileSync(process.execPath,['scripts/trace-export.mjs'],{input}).toString();
 assert.doesNotMatch(json,/secret/);
 assert.equal(JSON.parse(json).resourceSpans[0].scopeSpans[0].spans[0].endTimeUnixNano,'112000000');
});
import {runInNewContext} from 'node:vm';
import {isPublicListing} from '../launch-safety.js';
test('Firestore pages keep matching, filter unverified and ignore duplicate clicks',async()=>{
 const html=read('index.html');
 const source=html.slice(html.indexOf('let loadingProperties='),html.indexOf('document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener'));
 const docs=Array.from({length:102},(_,i)=>({id:String(i),data:()=>({verified:i!==101,isPublished:true,title:'House '+i})}));
 let calls=0;const context={returnTo:null,db:{},remoteListings:[],renderListings(){},collection(){},where(){},limit:n=>n,startAfter:d=>d,query:(...v)=>v,
 getDocs:async q=>{calls++;assert.equal(q.at(-1),100);if(calls===2)assert.equal(q[2].id,'99');const page=calls===1?docs.slice(0,100):docs.slice(100);return {docs:page,size:page.length}},
 document:{dispatchEvent(){}},Event,linkedPropertyId:'',isPublicListing,console};
 await runInNewContext(source+';Promise.all([loadPublishedProperties(),loadPublishedProperties()])',context);
 assert.equal(calls,2);assert.equal(context.remoteListings.length,101);assert.equal(context.remoteListings.at(-1).id,'100');
});
test('all browser entry modules parse',()=>{
 for(const [,input] of read('index.html').matchAll(/<script type="module">([\s\S]+?)<\/script>/g))execFileSync(process.execPath,['--check','--input-type=module'],{input});
});
