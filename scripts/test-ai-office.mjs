import assert from 'node:assert/strict'
import {tasks,work} from '../office-core.js'
assert.deepEqual(tasks('lead report + site visit',0),[0,1,4])
assert.equal(tasks('',6).length,6)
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