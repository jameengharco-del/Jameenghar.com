// Shared by the dashboard and its service worker. Preferences stay on this device.
(() => {
 const database="jgh-chat-preferences", store="settings";
 function open(){
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open(database,1);
   r.onupgradeneeded=()=>r.result.createObjectStore(store);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
 }
 async function read(){
  try{
   const db=await open();
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readonly"),r=tx.objectStore(store).get("sound");
    r.onsuccess=()=>resolve(r.result!==false);r.onerror=()=>reject(r.error);
    tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error);};
   });
  }catch{return false;}
 }
 async function write(enabled){
  const db=await open();
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(store,"readwrite");
   tx.objectStore(store).put(!!enabled,"sound");
   tx.oncomplete=()=>{db.close();resolve();};
   tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||new Error("Could not save sound preference."));};
  });
 }
 globalThis.JghChatSound={read,write};
})();
