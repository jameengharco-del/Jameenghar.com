// Convert sanitized provider events to OTLP/JSON for offline inspection.
// One root span per event. No outgoing traffic or credential data.
import {randomBytes} from 'node:crypto';
import {createInterface} from 'node:readline';
for await(const line of createInterface({input:process.stdin})){
 let r;try{r=JSON.parse(line)}catch{continue}
 if(r?.event!=='provider_request'||!Number.isSafeInteger(r.startedMs)||!Number.isSafeInteger(r.elapsedMs)||r.elapsedMs<0||!Number.isInteger(r.status)||!/^[a-z0-9.-]+$/.test(r.host))continue;
 const start=BigInt(r.startedMs)*1000000n;
 const span={traceId:randomBytes(16).toString('hex'),spanId:randomBytes(8).toString('hex'),name:'provider '+r.host,kind:3,
  startTimeUnixNano:String(start),endTimeUnixNano:String(start+BigInt(r.elapsedMs)*1000000n),
  attributes:[{key:'server.address',value:{stringValue:r.host}},{key:'http.response.status_code',value:{intValue:String(r.status)}}],
  status:{code:r.status>=400||!r.status||r.timeout?2:1}};
 console.log(JSON.stringify({resourceSpans:[{resource:{attributes:[{key:'service.name',value:{stringValue:'jameenghar-notifier'}}]},scopeSpans:[{scope:{name:'jg.provider'},spans:[span]}]}]}));
}
