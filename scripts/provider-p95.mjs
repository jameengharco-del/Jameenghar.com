import {createInterface} from 'node:readline';
const groups=new Map();
for await(const line of createInterface({input:process.stdin})){
 let row;try{row=JSON.parse(line)}catch{continue}
 if(row?.event!=='provider_request'||!Number.isFinite(row.elapsedMs)||row.elapsedMs<0)continue;
 const group=groups.get(row.host)||{times:[],errors:0};
 group.times.push(row.elapsedMs);
 if(!row.status||row.status>=400||row.timeout)group.errors++;
 groups.set(row.host,group);
}
for(const [host,{times,errors}] of groups){
 times.sort((a,b)=>a-b);
 console.log(JSON.stringify({host,count:times.length,errors,p95Ms:times[Math.ceil(times.length*.95)-1]}));
}
