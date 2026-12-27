const providerFailures=new Map();
// Only provider host, status and elapsed time. Never log URLs, bodies or tokens.
export async function providerRequest(url, options={}, timeout=10000){
 const host=new URL(url).hostname;
 const circuit=providerFailures.get(host);
 if(circuit?.until>Date.now())throw Error("Provider temporarily unavailable");
 const controller=new AbortController();
 const start=Date.now();
 const timer=setTimeout(()=>controller.abort(),timeout);
 let status=0;
 try{
  const response=await fetch(url,{...options,signal:controller.signal});
  status=response.status;
  // Buffer small provider responses before clearing the deadline.
  const bytes=response.body ? await response.arrayBuffer() : null;
  return new Response(bytes,{status,headers:response.headers});
 } catch(error){
  status=0;throw error;
 } finally {
  clearTimeout(timer);
  if(!status||status>=500||controller.signal.aborted){
   const count=(providerFailures.get(host)?.count||0)+1;
   providerFailures.set(host,{count,until:count>=5?Date.now()+15000:0});
  }else providerFailures.delete(host);
  console.info(JSON.stringify({event:"provider_request",host:new URL(url).hostname,
   startedMs:start,status,timeout:controller.signal.aborted,elapsedMs:Date.now()-start}));
 }
}
