import {verifyMedia} from "./file-check.js";
import {appendOwnerActivity} from "./owner-activity-log.js?v=2";
import {offerListingHandoff} from "./whatsapp-assistant/listing-handoff.js";
import {parseGoogleMapsPin} from "./property-location.js?v=2";
import {rememberDashboard} from "./dashboard-return.js?v=1";
import {mountSellerGuidance} from "./seller-form-guidance.js?v=size1";
import {createDemandMap} from "./demand-map.js?v=location-2";
import {attachLocalitySearch} from "./locality-search.js?v=seller-1";
import {readDimensions,mountDimensionHelp} from "./property-dimensions.js?v=1";
import {startSellerListingDraft} from "./seller-listing-draft.js?v=keep-draft-2";
import {initSellerDashboard} from "./seller-dashboard.js?v=highlights1";
import {initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,reload,signOut,sendPasswordResetEmail} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {getFirestore,doc,collection,getDoc,getDocs,query,where,setDoc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {mountPasswordControls} from "./password-controls.js?v=buyer-4";
const config={apiKey:"AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8",authDomain:"jameenghar-ffdfd.firebaseapp.com",projectId:"jameenghar-ffdfd",storageBucket:"jameenghar-ffdfd.firebasestorage.app",messagingSenderId:"554797022939",appId:"1:554797022939:web:5abc3fd7e68ea6aeca56fe"};
const app=initializeApp(config,"visitor-demand"),auth=getAuth(app),db=getFirestore(app);
const WORKER="https://jameenghar-imagekit-auth.jameenghar-co.workers.dev";
const $=id=>document.getElementById(id);
let currentUser=null, profileExists=false, stopWorkspace=null, listingDraft=null;
let creatingAccount=false;
const say=text=>{$("status").textContent=text;};
mountPasswordControls($("password"),{compact:true});
$("forgotPassword").onclick=async()=>{
 const email=$("email");if(!email.reportValidity()||!email.value.trim())return;
 try{await sendPasswordResetEmail(auth,email.value.trim());say("If this account exists, a JameenGhar reset email will be sent. Check inbox and spam.");}
 catch{say("Could not request a reset email. Please try again later.");}
};
const propertyForm=$("sellerForm"), locality=propertyForm.elements.locality, city=propertyForm.elements.city, pinInput=propertyForm.elements.mapPin;
const guidance=mountSellerGuidance(propertyForm,{onMapFocus:()=>showSellerMap()});
mountDimensionHelp(propertyForm);
let sellerMap=null;
propertyForm.addEventListener("separate-listing",()=>{sellerMap?.clearSelection();$("openGooglePin").hidden=true;$("googlePinStatus").textContent="";});
function showSellerMap(){
 if(!sellerMap)sellerMap=createDemandMap($("sellerLocationMap"),{initialZoom:10,precise:true,onSelect:point=>{
  pinInput.value=point?"https://www.google.com/maps?q="+point.lat.toFixed(6)+","+point.lng.toFixed(6):"";
  const googleLink=$("openGooglePin");googleLink.hidden=!point;
  if(point)googleLink.href=pinInput.value;else googleLink.removeAttribute("href");
  pinInput.dispatchEvent(new Event("change",{bubbles:true}));
  $("sellerLocationStatus").textContent=point?"✓ Private property pin selected. Drag it to adjust.":"Select the property pin on the map.";
 }});
 else sellerMap.refresh();
}
$("loadGooglePin").onclick=()=>{
 const point=parseGoogleMapsPin($("googlePinLink").value.trim()),status=$("googlePinStatus");
 if(!point){status.textContent="Use a full Google Maps link containing a selected pin. Short links cannot be read here.";return;}
 showSellerMap();sellerMap.focusArea(point.lat,point.lng,16);status.textContent="Private pin loaded. Check it on the map.";
};
attachLocalitySearch(locality,{
 getContext:()=>city.value,
 onFocus(lat,lng,label){showSellerMap();sellerMap.moveTo(lat,lng,14);$("sellerLocationStatus").textContent="Near "+label+" · Tap the exact property pin.";},
 onClear(){if(sellerMap)sellerMap.clearSelection();pinInput.value="";},
 onMessage(message){$("sellerLocationStatus").textContent=message;}
});
city.addEventListener("input",()=>{if(sellerMap)sellerMap.clearSelection();pinInput.value="";});
$("loginForm").onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true;
 try{
  const email=$("email").value.trim(),password=$("password").value;
  if(creatingAccount){
   if(password.length<6){say("Use at least 6 characters for your JameenGhar password.");return;}
   const {user}=await createUserWithEmailAndPassword(auth,email,password);
   await sendEmailVerification(user,{url:location.origin+"/seller-dashboard.html?view=post"});
   say("Verification email requested. Open it, then check verification here.");
  }else await signInWithEmailAndPassword(auth,email,password);
  $("password").value="";
 }catch(error){
  if(error.code==="auth/email-already-in-use")say("This email already has an account. Switch to sign in.");
  else say("Could not finish the request. Check your details or retry verification.");
 }
 finally{button.disabled=false;}
};
$("toggleSellerSignup").onclick=()=>{
 creatingAccount=!creatingAccount;
 $("toggleSellerSignup").textContent=creatingAccount?"Already registered? Sign in":"Create JameenGhar account";
 $("loginForm").querySelector('[type="submit"]').textContent=creatingAccount?"Create account":"Sign in";
 $("password").autocomplete=creatingAccount?"new-password":"current-password";
 $("forgotPassword").hidden=creatingAccount;say("");
};
$("resendSellerVerification").onclick=async()=>{
 const user=auth.currentUser;if(!user)return;
 $("resendSellerVerification").disabled=true;
 try{await sendEmailVerification(user,{url:location.origin+"/seller-dashboard.html?view=post"});say("Verification email requested. Check your inbox and spam.");}
 catch{say("Could not send verification. Please try again later.");}
 finally{$("resendSellerVerification").disabled=false;}
};
async function checkSellerVerification(){
 const user=auth.currentUser;if(!user)return;
 try{await reload(user);await user.getIdToken(true);
  if(!user.emailVerified){say("Email is not verified yet. Open the latest verification link.");return;}
  $("verifySellerPanel").hidden=true;say("");await loadDashboard(user);
 }catch{say("Could not open your workspace. Please retry.");}
}
$("checkSellerVerification").onclick=checkSellerVerification;
$("switchSellerAccount").onclick=()=>signOut(auth).catch(()=>say("Could not sign out. Please retry."));
async function loadDashboard(user){
 const profile=await getDoc(doc(db,"sellerProfiles",user.uid));profileExists=profile.exists();
 const accessRef=doc(db,"sellerWorkspaceAccess",user.uid);
 const access=await getDoc(accessRef);
 if(!profileExists&&!access.exists()){
  try{await setDoc(accessRef,{createdAt:serverTimestamp()});}
  catch(error){if(!(await getDoc(accessRef)).exists())throw error;}
 }
 if(stopWorkspace){stopWorkspace();stopWorkspace=null;}
 listingDraft?.stop();listingDraft=startSellerListingDraft(db,user,$("sellerForm"));
 const activeDraft=listingDraft;activeDraft.ready.then(()=>{if(listingDraft===activeDraft)offerListingHandoff($("sellerForm"));});
 $("sellerIntro").hidden=false;
 $("dashboard").hidden=false;
 $("sellerMain").classList.add("workspace-open");
 $("sellerForm").hidden=true;
 stopWorkspace=initSellerDashboard(db,user,{mediaApi:{findContactLeak,screenPropertyMedia,compressPhoto,getPermit,upload},
  hasSellerProfile:true,
  signOut:()=>signOut(auth),
  resetPassword:()=>sendPasswordResetEmail(auth,user.email)
 });
 rememberDashboard(user.uid,"seller");
 const url=new URL(location.href);
 if(url.searchParams.get("view")==="post"){url.searchParams.delete("view");history.replaceState(null,"",url);}
}
onAuthStateChanged(auth,async user=>{
 if(stopWorkspace){stopWorkspace();stopWorkspace=null;}
 listingDraft?.stop();listingDraft=null;
 $("sellerMain").classList.remove("workspace-open");
 $("sellerIntro").hidden=false;
 $("sellerLoadError").hidden=true;
 $("sellerMain").append($("sellerForm"));
 currentUser=user;$("loginPanel").hidden=true;$("verifySellerPanel").hidden=true;$("sellerForm").hidden=true;$("dashboard").hidden=true;
 if(!user){$("loginPanel").hidden=false;say("Sign in with your existing Buyer account.");return;}
 try{
  await reload(user);await user.getIdToken(true);
  if(!user.emailVerified){$("verifySellerPanel").hidden=false;say("Verify your email to open the property form.");return;}
  say("");await loadDashboard(user);
 }catch(error){$("sellerLoadError").hidden=false;say("Could not open your seller workspace. Please retry.");}
});
$("retrySeller").onclick=async()=>{
 if(!currentUser)return;
 $("retrySeller").disabled=true;
 try{await reload(currentUser);await currentUser.getIdToken(true);if(!currentUser.emailVerified)throw new Error();
  await loadDashboard(currentUser);$("sellerLoadError").hidden=true;say("");
 }catch{say("Could not open your seller workspace. Please retry.");}
 finally{$("retrySeller").disabled=false;}
};
$("signOutSeller").onclick=()=>signOut(auth).catch(()=>say("Could not sign out. Please retry."));
async function getPermit(user,kind="media"){
 while(true){
 if(currentUser?.uid!==user.uid)throw Error("Session changed. Please sign in again.");
 const ref=doc(db,"sellerUploadPermits",user.uid),snap=await getDoc(ref);
 const data=snap.exists()?snap.data():null;
 const age=data?.issuedAt?.toMillis?Date.now()-data.issuedAt.toMillis():Infinity;
 if(!data||age>=601000){await setDoc(ref,{issuedAt:serverTimestamp(),scanUsed:false,mediaCount:0,proofCount:0});return;}
 if(kind==="listing")return;
 if(kind==="scan"?!data.scanUsed:kind==="proof"?data.proofCount<1:data.mediaCount<3)return;
 const wait=Math.max(1000,601000-age);
 say("Upload service cooling down. Next batch in "+Math.ceil(wait/60000)+" min. Keep this tab open.");
 await new Promise(resolve=>setTimeout(resolve,Math.min(60000,wait)));
 }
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
  if(!tracks.length){stream.getTracks().forEach(t=>t.stop());return;}
  const audioStream=new MediaStream(tracks),mime=MediaRecorder.isTypeSupported("audio/webm;codecs=opus")?"audio/webm;codecs=opus":"audio/webm";
  const recorder=new MediaRecorder(audioStream,{mimeType:mime}),chunks=[];
  const finished=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>reject(new Error("Video audio capture failed."));recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||"audio/webm"}));});
  video.volume=0;recorder.start();await video.play();
  await new Promise(resolve=>{video.onended=resolve;video.onerror=resolve;});
  recorder.stop();const audio=await finished;stream.getTracks().forEach(t=>t.stop());
  if(!audio.size)return;
  const body=new FormData();body.append("audio",audio,"property-audio.webm");
  await getPermit(currentUser,"scan");
  const response=await fetch(WORKER+"/seller-scan",{method:"POST",headers:{Authorization:"Bearer "+await currentUser.getIdToken()},body});
  const data=await response.json();if(!response.ok||data.screened!==true)throw new Error(data.error||"Audio screening is unavailable. The property cannot be submitted until audio screening is complete.");
  const leak=findContactLeak(data.transcript);
  if(leak)throw new Error("Possible phone number, email or contact instructions were detected in the video audio. Please remove them before posting.");
 }finally{video.pause();URL.revokeObjectURL(url);}
}
async function screenPropertyMedia(photos,videos){
 say("Checking photos and video for phone numbers, links and QR codes…");
 await ensureMediaScanLibraries();
 const worker=await window.Tesseract.createWorker("eng+hin");
 try{
  for(const photo of photos)await scanImageForContact(photo,worker);
  for(const video of videos)await scanVideoFramesForContact(video,worker);
 }finally{await worker.terminate();}
 if(!videos.length)return;
 say("Checking spoken audio for contact details…");
 for(const video of videos)await transcribeVideoAudioForContact(video);
}

$("sellerForm").onsubmit=async e=>{
 e.preventDefault();if(!guidance.validate())return;const button=e.submitter;button.disabled=true;
 try{
  const form=e.currentTarget,d=Object.fromEntries(new FormData(form)),front=[...$("propertyFrontPhoto").files],interior=[...$("propertyInteriorPhoto").files],videos=[...$("propertyVideo").files],proof=$("proofDocument").files[0];
  const dimensions=readDimensions(d);
  if(!currentUser?.emailVerified)throw new Error("Sign in with a verified Buyer account.");
  const images=[...front,...interior],owner=currentUser;
  if(images.some(f=>f.size>5*1024*1024)||videos.some(f=>f.size>10*1024*1024)||proof&&proof.size>8*1024*1024)throw new Error("One of the files exceeds the size limit.");
  if(!d.title?.trim()||!d.city?.trim()||!d.locality?.trim()||![d.askingPrice,d.area].every(v=>Number.isFinite(Number(v))&&Number(v)>0))throw Error("Enter a title, city, locality, positive price and area.");
  await Promise.all([...images.map(file=>verifyMedia(file)),...videos.map(file=>verifyMedia(file,true)),...(proof?[verifyMedia(proof)]:[])]);
  if(findContactLeak([d.title,d.description,d.city,d.locality,d.facing,d.roadWidth,...[...images,...videos].map(f=>f.name)].join(" ")))throw new Error("Remove contact details from public text and filenames.");
  const durations=[];
  for(const video of videos){const duration=await new Promise((resolve,reject)=>{
   const el=document.createElement("video"),url=URL.createObjectURL(video);el.preload="metadata";
   el.onloadedmetadata=()=>{URL.revokeObjectURL(url);resolve(el.duration)};
   el.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not read video."))};el.src=url;
  });
  if(!Number.isFinite(duration)||duration<=0||duration>60){guidance.showIssue("propertyVideo","Choose a video that is 60 seconds or shorter.");throw new Error("Video must be 60 seconds or shorter.");}
   durations.push(duration);
  }
  if(!d.mapPin)throw new Error("Select the property pin on the map before submitting.");
  const pin=new URL(d.mapPin);if(pin.protocol!=="https:")throw new Error("Use an HTTPS map link.");
  if(images.length||videos.length)await screenPropertyMedia(images,videos);
  say(images.length||videos.length||proof?"Uploading property media…":"Submitting for review…");
  const photos=[];
  for(const photo of images){
   await getPermit(owner);
   const result=await upload("/seller-media",await compressPhoto(photo),"/smart-matching/properties/photos");
   if(!result.url)throw new Error("Photo upload failed.");photos.push(result.url);
  }
  const clips=[];
  for(const video of videos){
   await getPermit(owner);
   const clip=await upload("/seller-media",video,"/smart-matching/properties/videos");
   if(!clip.url)throw Error("Video upload failed.");clips.push(clip);
  }
  const uploadedVideo=clips[0]||{url:"",fileSize:0};
  let uploadedProof=null;
  if(proof){await getPermit(owner,"proof");say("Uploading private proof…");uploadedProof=await upload("/seller-proof",proof);
   if(!uploadedProof.fileId||uploadedProof.isPrivateFile!==true)throw new Error("Private proof protection could not be confirmed.");}
  if(owner.uid!==currentUser?.uid)throw Error("Session changed.");
  await getPermit(owner,"listing");
  const propertyRef=doc(collection(db,"marketplaceProperties")),proofRef=doc(collection(db,"marketplacePrivate")),batch=writeBatch(db);
  batch.set(proofRef,{recordType:"seller_property",recordId:propertyRef.id,declaredListerType:d.listerType,createdBy:currentUser.uid,createdByName:d.sellerName.trim(),contactEmail:currentUser.email,mapPin:d.mapPin.trim(),...(uploadedProof?{proofFileId:uploadedProof.fileId,proofFilePath:uploadedProof.filePath,proofFileSize:uploadedProof.fileSize,proofMimeType:uploadedProof.fileType}:{}),proofStatus:"pending",createdAt:serverTimestamp()});
  batch.set(propertyRef,{...dimensions,description:(d.description||"").trim(),title:d.title.trim(),transactionType:d.transactionType,propertyType:d.propertyType,city:d.city.trim(),locality:d.locality.trim(),approxArea:d.locality.trim()+", "+d.city.trim(),askingPrice:Number(d.askingPrice),area:Number(d.area),areaUnit:d.areaUnit,facing:d.facing.trim(),roadWidth:d.roadWidth.trim(),photoUrls:photos,photoTypes:[...front.map(()=>"front"),...interior.map(()=>"interior")],extraVideoUrls:clips.slice(1).map(c=>c.url),videoUrl:uploadedVideo.url,videoDurationSeconds:Math.ceil((durations[0]||0)*10)/10,videoFileSize:uploadedVideo.fileSize,photoCount:photos.length,proofStatus:"pending",proofDocumentId:proofRef.id,status:"pending_verification",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  batch.set(doc(db,"sellerApplications",propertyRef.id),{sellerUid:currentUser.uid,propertyId:propertyRef.id,createdAt:serverTimestamp()});
  batch.set(doc(db,"sellerIdentity",currentUser.uid),{role:d.listerType,displayName:d.sellerName.trim(),email:currentUser.email,updatedAt:serverTimestamp()},{merge:true});
  if(!profileExists)batch.set(doc(db,"sellerProfiles",currentUser.uid),{firstPropertyId:propertyRef.id,createdAt:serverTimestamp()});
  appendOwnerActivity(batch,db,currentUser,"seller","submit_property",propertyRef.id);await batch.commit();await listingDraft?.complete().catch(()=>{});form.reset();sellerMap?.clearSelection();await loadDashboard(currentUser);
  say("Property submitted for Owner review. A document photo is optional.");
 }catch(error){say(error.message||"Submission failed. Please try again.");}
 finally{button.disabled=false;}
};









