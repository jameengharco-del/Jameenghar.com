import {readFile} from "node:fs/promises";
import {decryptBackup} from "../backup-crypto.js";
const path=process.argv[2];
if(!path||!process.stdin.isTTY){console.error("Usage: node scripts/verify-core-backup.mjs FILE.jghbackup (interactive terminal)");process.exit(1);}
process.stderr.write("Backup passphrase (hidden): ");
const pass=await new Promise(resolve=>{
 let s="";process.stdin.setRawMode(true);process.stdin.resume();
 function input(chunk){for(const c of chunk.toString()){
  if(c==="\u0003"){process.stdin.setRawMode(false);process.exit(1);}
  if(c==="\r"||c==="\n"){process.stdin.off("data",input);process.stdin.setRawMode(false);process.stdin.pause();process.stderr.write("\n");resolve(s);return;}
  if(c==="\u007f"||c==="\b")s=s.slice(0,-1);else s+=c;
 }}process.stdin.on("data",input);
});
try{
 const file=JSON.parse(await readFile(path,"utf8")),data=await decryptBackup(file,pass);
 if(data.version!==1||!data.collections||typeof data.collections!=="object")throw Error();
 for(const rows of Object.values(data.collections))if(!Array.isArray(rows)||rows.some(r=>!r.id||!r.data))throw Error();
 console.log("Backup integrity verified. Collection record counts only.");
 for(const [name,rows] of Object.entries(data.collections))console.log(name+": "+rows.length);
}catch{console.error("Could not verify backup. Check the file and passphrase.");process.exitCode=1;}
