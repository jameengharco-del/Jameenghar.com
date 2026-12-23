const enc=new TextEncoder();
function to64(b){let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
function from64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function keyFor(passphrase,salt,iterations,usage){
 const base=await crypto.subtle.importKey("raw",enc.encode(passphrase),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,[usage]);
}
export async function encryptBackup(payload,passphrase){
 if(passphrase.length<12)throw Error("Passphrase must have at least 12 characters.");
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=600000;
 const plain=enc.encode(JSON.stringify(payload));
 try{
  const key=await keyFor(passphrase,salt,iterations,"encrypt");
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,plain);
  return {format:"jgh-core-v1",kdf:"PBKDF2-SHA256",iterations,cipher:"AES-256-GCM",salt:to64(salt),iv:to64(iv),data:to64(new Uint8Array(data))};
 }finally{plain.fill(0);}
}
export async function decryptBackup(file,passphrase){
 if(file?.format!=="jgh-core-v1"||file.kdf!=="PBKDF2-SHA256"||file.cipher!=="AES-256-GCM"||file.iterations!==600000)throw Error("Unsupported backup format.");
 const salt=from64(file.salt),iv=from64(file.iv);
 if(salt.length!==16||iv.length!==12)throw Error("Invalid backup.");
 const key=await keyFor(passphrase,salt,file.iterations,"decrypt");
 const plain=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv},key,from64(file.data)));
 try{return JSON.parse(new TextDecoder().decode(plain));}finally{plain.fill(0);}
}
