import worker from './worker.js'
import {match,localFilters} from '../../property-ai.js'
import assert from 'node:assert/strict'
const env={AI:{run:async()=>({response:'ok'})}}
const ask=(input,origin='https://jameenghar.com')=>{
 const body=JSON.stringify({task:'chat',input})
 return worker.fetch(new Request('https://example.org/ask',{method:'POST',body,headers:{origin,'Content-Type':'application/json','Content-Length':String(body.length)}}),env).then(r=>r.status)
}
assert.equal(await ask('test','https://example.org'),403)
assert.equal(await ask('1234567890'),400)
for(let i=0;i<8;i++)assert.equal(await ask('house'),200)
assert.equal(await ask('house'),429)
const rows=[{price:100,kind:'Apartment / Flat',city:'Jaipur',purpose:'Buy'}]
assert.equal(match(rows,{max:100,kind:'Flat',place:'jaipur'}).length,1)
assert.equal(match(rows,{max:99}).length,0)
assert.equal(match(rows,{purpose:'Rent'}).length,0)
console.log('passed')
assert.equal(localFilters('Flat in Jaipur under 50 lakh',rows).max,5000000)
