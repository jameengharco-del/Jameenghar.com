// Keep only opaque IDs in session storage. Never queue message text or tokens.
const pending=new Map();
const endpoint='https://jameenghar-lead-notifier.jameenghar-co.workers.dev';
const idOk=id=>typeof id==='string'&&/^[A-Za-z0-9]{20}$/.test(id);
export function payloadFor(type,data){
 if(type==='new-lead'&&idOk(data?.id))return {id:data.id};
 if(type==='chat-message'&&idOk(data?.messageId)&&/^[a-zA-Z0-9_-]{1,160}$/.test(data.threadId||''))return {threadId:data.threadId,messageId:data.messageId};
 throw Error('Invalid notification');
}
const keyFor=user=>'jg-alert-v1:'+user.uid;
function read(user){
 try{return JSON.parse(sessionStorage.getItem(keyFor(user))||'[]').filter(x=>Date.now()-x.at<480000&&x.at<=Date.now()).slice(-24)}catch{return []}
}
function store(user,rows){try{sessionStorage.setItem(keyFor(user),JSON.stringify(rows.slice(-24)))}catch{}}
const watchers=new WeakSet();
export async function resumeAlerts(user){
 if(!user?.uid)return;
 if(!watchers.has(user)){
  watchers.add(user);
  window.addEventListener('online',()=>{watchers.delete(user);if(user.auth?.currentUser?.uid===user.uid)void resumeAlerts(user)},{once:true});
 }
 for(const job of read(user)){
  if(job.state==='waiting'&&navigator.onLine)await sendAlert(user,job.type,job.payload,job.at);
 }
}
export function sendAlert(user,type,data,at=Date.now()){
 if(!user?.uid)return;
 let payload;try{payload=payloadFor(type,data)}catch{return}
 const key=type+':'+(payload.id||payload.messageId);
 const lock=user.uid+':'+key;
 if(pending.has(lock))return pending.get(lock);
 const run=async()=>{
  const set=state=>{
   const rest=read(user).filter(j=>j.key!==key);
   if(state)rest.push({key,type,payload,at,state});
   store(user,rest);
  };
  if(read(user).some(j=>j.key===key&&j.state!=='waiting'))return;
  set('waiting');
  if(!navigator.onLine){void resumeAlerts(user);return}
  for(let attempt=0;attempt<3;attempt++){
   if(attempt)await new Promise(resolve=>setTimeout(resolve,500*2**attempt+Math.random()*300));
   if(Date.now()-at>480000||user.auth&&user.auth.currentUser?.uid!==user.uid)return;
   try{
    const token=await user.getIdToken();
    set('unknown');
    const r=await fetch(endpoint+'/'+type,{method:'POST',credentials:'omit',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true,signal:AbortSignal.timeout(8000)});
    if(r.ok){set('accepted');return}
    if(r.status!==503&&r.status!==429){set('failed');return}
    if(r.status===429){set('limited');return}
   }catch{set('unknown');return}
  }
  set('failed');
 };
 const p=run().finally(()=>pending.delete(lock));pending.set(lock,p);return p;
}
