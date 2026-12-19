import {initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,reload} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {getFirestore,doc,collection,getDoc,getDocs,query,where,setDoc,updateDoc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {mountPasswordControls} from "./password-controls.js?v=buyer-3";
const config={apiKey:"AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8",authDomain:"jameenghar-ffdfd.firebaseapp.com",projectId:"jameenghar-ffdfd",storageBucket:"jameenghar-ffdfd.firebasestorage.app",messagingSenderId:"554797022939",appId:"1:554797022939:web:5abc3fd7e68ea6aeca56fe"};
const app=initializeApp(config,"visitor-demand"),auth=getAuth(app),db=getFirestore(app);
const WORKER="https://jameenghar-imagekit-auth.jameenghar-co.workers.dev";
const $=id=>document.getElementById(id);
let currentUser=null, profileExists=false;
const say=text=>{$("status").textContent=text;};
mountPasswordControls($("password"));
$("loginForm").onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true;
 try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);$("password").value="";}
 catch{say("Could not sign in. Check your JameenGhar email and password.");}
 finally{button.disabled=false;}
};
async function loadDashboard(user){
 const profile=await getDoc(doc(db,"sellerProfiles",user.uid));profileExists=profile.exists();
 $("heading").textContent=profileExists?"Seller Dashboard":"Post your first property";
 $("dashboard").hidden=!profileExists;$("sellerForm").hidden=profileExists;
 if(!profileExists)return;
 const root=$("applications");root.textContent="Loading submissions…";
 const apps=await getDocs(query(collection(db,"sellerApplications"),where("sellerUid","==",user.uid)));
 root.replaceChildren();
 for(const item of apps.docs){
  const property=await getDoc(doc(db,"marketplaceProperties",item.id));
  if(!property.exists())continue;
  const data=property.data(),card=document.createElement("article");
  card.textContent=(data.title||"Property")+" · "+(data.status==="active"?"Published":data.status==="rejected"?"Rejected":"Pending review");
  root.append(card);
 }
 if(!root.children.length)root.textContent="No submissions found.";
}
onAuthStateChanged(auth,async user=>{
 currentUser=user;$("loginPanel").hidden=true;$("sellerForm").hidden=true;$("dashboard").hidden=true;
 if(!user){$("loginPanel").hidden=false;say("Sign in with your existing Buyer account.");return;}
 try{
  await reload(user);await user.getIdToken(true);
  if(!user.emailVerified){say("Verify your email in your Buyer account before posting.");return;}
  say("");await loadDashboard(user);
 }catch(error){say(error.message||"Could not load your seller details.");}
});
$("newProperty").onclick=()=>{$("sellerForm").hidden=false;$("dashboard").hidden=true;say("");};
async function getPermit(user){
 const ref=doc(db,"sellerUploadPermits",user.uid),snap=await getDoc(ref);
 const data=snap.exists()?snap.data():null;
 const age=data?.issuedAt?.toMillis?Date.now()-data.issuedAt.toMillis():Infinity;
 if(data && age<20*60*1000 && !data.scanUsed)return;
 if(data && age<10*60*1000)throw new Error("Please wait 10 minutes after the previous scan before retrying.");
 await setDoc(ref,{issuedAt:serverTimestamp(),scanUsed:false,mediaCount:0,proofCount:0});
}
async function upload(path,file,folder){
 const body=new FormData();body.append("file",file);if(folder)body.append("folder",folder);
 const response=await fetch(WORKER+path,{method:"POST",headers:{Authorization:"Bearer "+await currentUser.getIdToken()},body});
 const data=await response.json();if(!response.ok)throw new Error(data.error||"Upload failed.");
 return data;
}
function compressPhoto(file){
 return new Promise((resolve,reject)=>{
  const img=new Image(),url=URL.createObjectURL(file);
  img.onload=()=>{try{const scale=Math.min(1,1800/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{URL.revokeObjectURL(url);if(!blob)return reject(new Error("Photo compression failed."));resolve(new File([blob],file.name.replace(/\.[^.]+$/,"")+".webp",{type:"image/webp"}));},"image/webp",0.84);}catch(e){URL.revokeObjectURL(url);reject(e);}};
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not read one of the property photos."));};img.src=url;
 });
}
function loadExternalScript(src,globalName){
 return new Promise((resolve,reject)=>{
  if(window[globalName])return resolve();
  const s=document.createElement("script");s.src=src;s.async=true;
  s.onload=()=>window[globalName]?resolve():reject(new Error("Media safety scanner did not initialize."));
  s.onerror=()=>reject(new Error("Could not load the required media safety scanner. Please retry."));
  document.head.appendChild(s);
 });
}
const CONTACT_PATTERN=[
 /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
 /(?:https?:\/\/|www\.)\S+/i,
 /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/,
 /(?:whats?app|call|phone|mobile|contact|telegram|instagram|facebook|dm|text me|call me|number|reach me|फोन|कॉल|संपर्क|मोबाइल|नंबर|व्हाट्सऐप|मैसेज)\s*(?:me|us|at|on|:|-)?/i,
 /@[a-z0-9._]{3,}/i
];
function findContactLeak(text){
 const digits=String(text||"").replace(/[०-९]/g,ch=>String("०१२३४५६७८९".indexOf(ch)));
 const t=digits.replace(/\s+/g," ").trim();
 return CONTACT_PATTERN.some(rx=>rx.test(t))?t.slice(0,500):"";
}
async function ensureMediaScanLibraries(){
 await loadExternalScript("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js","jsQR");
 await loadExternalScript("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js","Tesseract");
}
async function scanCanvasForContact(canvas,worker,label){
 const ctx=canvas.getContext("2d",{willReadFrequently:true}),frame=ctx.getImageData(0,0,canvas.width,canvas.height);
 const qr=window.jsQR(frame.data,frame.width,frame.height,{inversionAttempts:"attemptBoth"});
 if(qr&&findContactLeak(qr.data))throw new Error("Contact details or a QR code with contact information were detected in "+label+". Please remove them.");
 const result=await worker.recognize(canvas),leak=findContactLeak(result.data.text);
 if(leak)throw new Error("Possible contact details detected by OCR in "+label+". Please remove them before posting.");
}
async function scanImageForContact(file,worker){
 const url=URL.createObjectURL(file);
 try{
  const img=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=()=>reject(new Error("Could not inspect property photo."));x.src=url;});
  const canvas=document.createElement("canvas"),scale=Math.min(1,1400/Math.max(img.width,img.height));
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
  await scanCanvasForContact(canvas,worker,"a property photo");
 }finally{URL.revokeObjectURL(url);}
}
async function scanVideoFramesForContact(file,worker){
 const url=URL.createObjectURL(file),video=document.createElement("video");
 try{
  video.preload="auto";video.src=url;
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error("Could not inspect video frames."));});
  const canvas=document.createElement("canvas"),scale=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  for(const fraction of [0.05,0.25,0.5,0.75,0.95]){
   video.currentTime=Math.min(Math.max(0,video.duration-0.05),video.duration*fraction);
   await new Promise(resolve=>{video.onseeked=resolve;});
   canvas.getContext("2d").drawImage(video,0,0,canvas.width,canvas.height);
   await scanCanvasForContact(canvas,worker,"the property video");
  }
 }finally{video.pause();URL.revokeObjectURL(url);}
}
async function transcribeVideoAudioForContact(file){
 const url=URL.createObjectURL(file),video=document.createElement("video");
 try{
  video.src=url;video.preload="auto";
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error("Could not inspect video audio."));});
  if(typeof video.captureStream!=="function")throw new Error("This browser cannot safely inspect video audio. Please use the latest Chrome browser.");
  const stream=video.captureStream(),tracks=stream.getAudioTracks();
  if(!tracks.length){stream.getTracks().forEach(t=>t.stop());await updateDoc(doc(db,"sellerUploadPermits",currentUser.uid),{scanUsed:true});return;}
  const audioStream=new MediaStream(tracks),mime=MediaRecorder.isTypeSupported("audio/webm;codecs=opus")?"audio/webm;codecs=opus":"audio/webm";
  const recorder=new MediaRecorder(audioStream,{mimeType:mime}),chunks=[];
  const finished=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>reject(new Error("Video audio capture failed."));recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||"audio/webm"}));});
  video.volume=0;recorder.start();await video.play();
  await new Promise(resolve=>{video.onended=resolve;video.onerror=resolve;});
  recorder.stop();const audio=await finished;stream.getTracks().forEach(t=>t.stop());
  if(!audio.size)return;
  const body=new FormData();body.append("audio",audio,"property-audio.webm");
  const response=await fetch(WORKER+"/seller-scan",{method:"POST",headers:{Authorization:"Bearer "+await currentUser.getIdToken()},body});
  const data=await response.json();if(!response.ok||data.screened!==true)throw new Error(data.error||"Audio screening is unavailable. The property cannot be submitted until audio screening is complete.");
  const leak=findContactLeak(data.transcript);
  if(leak)throw new Error("Possible phone number, email or contact instructions were detected in the video audio. Please remove them before posting.");
 }finally{video.pause();URL.revokeObjectURL(url);}
}
async function screenPropertyMedia(photos,video){
 say("Checking photos and video for phone numbers, links and QR codes…");
 await ensureMediaScanLibraries();
 const worker=await window.Tesseract.createWorker("eng+hin");
 try{
  for(const photo of photos)await scanImageForContact(photo,worker);
  await scanVideoFramesForContact(video,worker);
 }finally{await worker.terminate();}
 say("Checking spoken audio for contact details…");
 await transcribeVideoAudioForContact(video);
}

$("sellerForm").onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true;
 try{
  const form=e.currentTarget,d=Object.fromEntries(new FormData(form)),front=$("propertyFrontPhoto").files[0],interior=$("propertyInteriorPhoto").files[0],video=$("propertyVideo").files[0],proof=$("proofDocument").files[0];
  if(!currentUser?.emailVerified)throw new Error("Sign in with a verified Buyer account.");
  if(!front||!interior||!video||!proof)throw new Error("Add both photos, one video and the private proof.");
  if(front.size>5*1024*1024||interior.size>5*1024*1024||video.size>10*1024*1024||proof.size>8*1024*1024)throw new Error("One of the files exceeds the size limit.");
  if(findContactLeak([d.title,d.city,d.locality,d.facing,d.roadWidth,front.name,interior.name,video.name].join(" ")))throw new Error("Remove contact details from public text and filenames.");
  const duration=await new Promise((resolve,reject)=>{
   const el=document.createElement("video"),url=URL.createObjectURL(video);el.preload="metadata";
   el.onloadedmetadata=()=>{URL.revokeObjectURL(url);resolve(el.duration)};
   el.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not read video."))};el.src=url;
  });
  if(!Number.isFinite(duration)||duration<=0||duration>60)throw new Error("Video must be 60 seconds or shorter.");
  const pin=new URL(d.mapPin);if(pin.protocol!=="https:")throw new Error("Use an HTTPS map link.");
  await getPermit(currentUser);
  await screenPropertyMedia([front,interior],video);
  say("Uploading property media…");
  const photos=[];
  for(const photo of [front,interior]){
   const result=await upload("/seller-media",await compressPhoto(photo),"/smart-matching/properties/photos");
   if(!result.url)throw new Error("Photo upload failed.");photos.push(result.url);
  }
  const uploadedVideo=await upload("/seller-media",video,"/smart-matching/properties/videos");
  say("Uploading private proof…");
  const uploadedProof=await upload("/seller-proof",proof);
  if(!uploadedVideo.url||!uploadedProof.fileId||uploadedProof.isPrivateFile!==true)throw new Error("Private proof protection could not be confirmed.");
  const propertyRef=doc(collection(db,"marketplaceProperties")),proofRef=doc(collection(db,"marketplacePrivate")),batch=writeBatch(db);
  batch.set(proofRef,{recordType:"seller_property",recordId:propertyRef.id,declaredListerType:d.listerType,createdBy:currentUser.uid,createdByName:d.sellerName.trim(),contactEmail:currentUser.email,mapPin:d.mapPin.trim(),proofFileId:uploadedProof.fileId,proofFilePath:uploadedProof.filePath,proofFileSize:uploadedProof.fileSize,proofMimeType:uploadedProof.fileType,proofStatus:"pending",createdAt:serverTimestamp()});
  batch.set(propertyRef,{title:d.title.trim(),transactionType:d.transactionType,propertyType:d.propertyType,city:d.city.trim(),locality:d.locality.trim(),approxArea:d.locality.trim()+", "+d.city.trim(),askingPrice:Number(d.askingPrice),area:Number(d.area),areaUnit:d.areaUnit,facing:d.facing.trim(),roadWidth:d.roadWidth.trim(),photoUrls:photos,photoTypes:["front","interior"],videoUrl:uploadedVideo.url,videoDurationSeconds:Math.round(duration*10)/10,videoFileSize:uploadedVideo.fileSize,photoCount:2,proofStatus:"pending",proofDocumentId:proofRef.id,status:"active",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  batch.set(doc(db,"properties","smart_"+propertyRef.id),{
   title:d.title.trim(),transactionType:d.transactionType,propertyType:d.propertyType,
   city:d.city.trim(),locality:d.locality.trim(),price:Number(d.askingPrice),area:Number(d.area),
   areaUnit:d.areaUnit,facing:d.facing.trim(),roadWidth:d.roadWidth.trim(),photoUrls:photos,
   photoTypes:["front","interior"],videoUrl:uploadedVideo.url,videoDurationSeconds:Math.round(duration*10)/10,
   isPublished:true,source:"verified-seller",sourceMarketplacePropertyId:propertyRef.id,publishedAt:serverTimestamp()
  });
  batch.update(doc(db,"sellerUploadPermits",currentUser.uid),{submittedPropertyId:propertyRef.id});
  batch.set(doc(db,"sellerApplications",propertyRef.id),{sellerUid:currentUser.uid,propertyId:propertyRef.id,createdAt:serverTimestamp()});
  if(!profileExists)batch.set(doc(db,"sellerProfiles",currentUser.uid),{firstPropertyId:propertyRef.id,createdAt:serverTimestamp()});
  await batch.commit();form.reset();await loadDashboard(currentUser);
  say("Property published after the required checks. Your private proof remains confidential.");
 }catch(error){say(error.message||"Submission failed. Please try again.");}
 finally{button.disabled=false;}
};
