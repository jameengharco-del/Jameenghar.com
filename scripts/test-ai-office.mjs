import assert from 'node:assert/strict'
import {tasks,work} from '../office-core.js'
assert.deepEqual(tasks('lead report + site visit',0),[0,1,4])
assert.equal(tasks("",11).length,11)
const props=[{city:'Jaipur',price:4900000,verified:true,isPublished:true,propertyType:'Flat',id:'example'}]
assert.match(work(2,'Jaipur flat 50 lakh',[],props),/results: 1/)
assert.match(work(2,'Jaipur flat 40 lakh',[],props),/results: 0/)
assert.match(work(2,'',[],[{...props[0],verified:false}]),/results: 0/)
assert.match(work(3,'',[],props),/photos/)
const rows=[{index:1,status:'new',due:true,date:'2025-01-01',late:true},{index:2,closed:true,status:'closed-won'}]
assert.match(work(0,'',rows),/Overdue 1/)
assert.match(work(1,'',rows),/#1/)
assert.match(work(4,'',rows),/stage: 0/)
assert.match(work(5,'',rows),/100.0%/)
console.log('Office checks passed')
assert.match(work(8,'आय 50000 खर्च 12000 खर्च 3000'),/35,000/)
assert.match(work(8,'income 10.25 expense 2.50'),/7.75/)
assert.match(work(10,'',rows),/प्राथमिकताएँ/)
assert.deepEqual(tasks('पूरी टीम की मीटिंग',0),Array.from({length:11},(_,i)=>i))
assert.ok(tasks('मेरी वेबसाइट',0).includes(7))
assert.match(work(6,'',null,[]),/No complete/)
assert.match(work(0,'',[{today:true}]),/लीड: 1/)