import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {verifyMedia} from '../file-check.js';
import {sendAlert,resumeAlerts,payloadFor} from '../alert-outbox.js';
for(const page of ['index','seller-dashboard','seller-onboarding','admin','construction'])test(page+' inline scripts covered and valid',()=>{
 const html=readFileSync(page+'.html','utf8');
 const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
 assert.ok(!policy.includes('unsafe-inline'));
 assert.ok(html.indexOf('Content-Security-Policy')<html.indexOf('<script'));
 for(const [,attr,body] of html.matchAll(/<script\b([^>]*)>([^]*?)<\/script>/gi)){
  if(attr.includes('src='))continue;
  assert.ok(policy.includes('sha256-'+createHash('sha256').update(body.replace(/\r\n/g,'\n')).digest('base64')));
  execFileSync(process.execPath,['--check','--input-type=module'],{input:body});
 }
});
test('reject disguised media',async()=>{
 await assert.rejects(verifyMedia(new Blob(['wrong content here'],{type:'image/jpeg'})));
 await verifyMedia(new Blob(['RIFF1234WEBP'],{type:'image/webp'}));
 await assert.rejects(verifyMedia(new Blob(['RIFF1234WEBP'],{type:'video/mp4'}),true));
});
test('offline, reconnect and double-click safety',async t=>{
 let store='',calls=0,online=false;
 const user={uid:'mock',getIdToken:async()=>'token'};
 user.auth={currentUser:user};
 Object.defineProperty(globalThis,'navigator',{value:{get onLine(){return online}},configurable:true});
 globalThis.window={addEventListener(){}};
 globalThis.sessionStorage={getItem:()=>store,setItem:(_,v)=>store=v};
 t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response('{}',{status:202})});
 const job={id:'a'.repeat(20),text:'private'};
 assert.throws(()=>payloadFor('new-lead',{id:'bad'}));
 await sendAlert(user,'new-lead',job);assert.equal(calls,0);assert.ok(!store.includes('private'));
 online=true;await Promise.all([resumeAlerts(user),resumeAlerts(user)]);
 assert.equal(calls,1);assert.ok(!store.includes('token'));
 await sendAlert(user,'new-lead',job);assert.equal(calls,1);
});
