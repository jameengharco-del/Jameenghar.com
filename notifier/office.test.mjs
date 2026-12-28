import {officeEligible,officePlan,unpack} from './worker.js'
import assert from 'node:assert/strict'
import test from 'node:test'
const root='projects/jameenghar-ffdfd/databases/(default)/documents/'
const x={status:'new',assignedTo:'unassigned',assignedAgentName:'Unassigned',remarks:'',followUpDate:'',source:'website',enquiryType:'buyer'}
const doc={updateTime:'rev',fields:{days:{integerValue:'1'},enabled:{booleanValue:true},since:{timestampValue:'2026-10-01T00:00:00Z'}}}
const staff=['a','b'].map(id=>({id,status:'approved',name:id,role:'crm',doc:{updateTime:'v'}}))
const leads=[1,2,3].map(i=>({name:root+'leads/'+i,updateTime:'l'+i,fields:{...Object.fromEntries(Object.entries(x).map(([k,v])=>[k,{stringValue:v}])),createdAt:{timestampValue:'2026-11-01T00:00:00Z'}}}))
test('Only untouched public leads',()=>{
 assert(officeEligible(x))
 for(const overrides of [{source:'crm'},{status:'closed-won'},{assignedTo:'employee'},{enquiryType:'home-loan'},{followUpDate:'2026-11-02'},{remarks:'owner handled'},{assignedAt:'old'}])assert(!officeEligible({...x,...overrides}))
})
test('atomic rotation with date, version checks, activity and cursor',()=>{
 const w=officePlan(doc,staff,leads,Date.parse('2026-11-01T20:00:00Z'))
 assert.deepEqual(w.filter((_,i)=>i%2).map(r=>unpack(r.update.fields).assignedTo),['a','b','a'])
 assert.equal(unpack(w[1].update.fields).followUpDate,'2026-11-03')
 assert.equal(w[1].currentDocument.updateTime,'l1')
 assert.equal(w[0].currentDocument.updateTime,'rev')
 assert.equal(w[2].currentDocument.exists,false)
 assert.equal(unpack(w[0].update.fields).cursorName,leads[2].name)
 const next=officePlan({...doc,fields:{...doc.fields,...w[0].update.fields}},staff,[leads[0]],Date.now())
 assert.equal(unpack(next[1].update.fields).assignedTo,'b')
})
test('No staff holds cursor and pause prevents writes',()=>{
 assert.equal(unpack(officePlan(doc,[],leads,Date.now())[0].update.fields).cursor,'')
 assert.deepEqual(officePlan({...doc,fields:{}},staff,leads,Date.now()),[])
})