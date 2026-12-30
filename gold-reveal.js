export function reveal(container,p){
 const c=document.createElement("canvas"),g=c.getContext("2d");
 c.width=1080;c.height=1920;c.style.cssText="display:block;width:min(94vw,40vh,420px);margin:auto;border-radius:10px";
 const tools=document.createElement("div");tools.style.cssText="display:flex;justify-content:center;gap:8px;padding:10px";
 const replay=document.createElement("button"),save=document.createElement("button"),msg=document.createElement("span");
 replay.textContent="Replay";save.textContent="Save silent preview";tools.append(replay,save,msg);container.append(c,tools);
 const gold="#efc680",white="#fff1d7",dark="#100e0b";
 const logo=new Image(),mask=document.createElement("canvas");mask.width=900;mask.height=396;
 let ready=false;
 logo.onload=()=>{
  const ctx=mask.getContext("2d");ctx.drawImage(logo,0,-242,900,900);
  const pixels=ctx.getImageData(0,0,900,396),a=pixels.data;
  for(let i=0;i<a.length;i+=4){
   const k=Math.min(1,Math.max(0,(235-Math.min(a[i],a[i+1],a[i+2]))/180));
   const light=.89+.11*Math.sin(Math.floor(i/3600)*.05);
   a[i]=255*light;a[i+1]=211*light;a[i+2]=132*light;a[i+3]*=k;
  }
  ctx.putImageData(pixels,0,0);ready=true;
 };
 logo.src="/jameenghar-logo.png";
 const clips=[];
 for(const src of new Set([...(p.photoUrls||[]),p.videoUrl,...(p.extraVideoUrls||[])])){
  if(typeof src!=="string"||!src.startsWith("https://ik.imagekit.io/"))continue;
  const photo=p.photoUrls?.includes(src);
  const media=photo?new Image():document.createElement("video");
  if(!photo){media.muted=true;media.playsInline=true;media.preload="metadata"}
  media.crossOrigin="anonymous";media.src=src;clips.push({media,photo});
 }
 let active=null;
 function stopClip(){if(active){active.pause();active=null}}
 function brand(t,y){
  if(!ready){roof(y,.9,ease(t/1.8));text("JameenGhar",y+300,106,gold);return}
  for(const [top,h,start] of [[0,168,0],[168,128,.8],[296,100,1.6]]){
   const width=Math.ceil(900*ease((t-start)/1.12));if(!width)continue;
   g.save();g.shadowBlur=width<900?28:8;g.shadowColor=gold;
   g.drawImage(mask,0,top,width,h,90,y+top-198,width,h);g.restore();
  }
 }
 const price=Number(p.price),amount=price>0?"₹"+(price>=1e7?+(price/1e7).toFixed(3)+" Cr":price>=1e5?+(price/1e5).toFixed(3)+" Lakh":price.toLocaleString("en-IN")):"Price on request";
 const label=[p.propertyType,p.purpose].filter(Boolean).join("  ·  ").toUpperCase();
 const glow=g.createRadialGradient(540,800,0,540,800,1000);glow.addColorStop(0,"#392614");glow.addColorStop(1,"#050505");
 const ease=n=>{n=Math.min(1,Math.max(0,n));return n*n*(3-2*n)};
 function text(str,y,size,color=white,spacing=0){
  g.fillStyle=color;g.font=size+"px Georgia,serif";g.textAlign="center";g.letterSpacing=spacing+"px";g.fillText(str,540,y,912);
 }
 function line(x,y,u,v,width=2){g.strokeStyle=gold;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 function roof(y,scale,progress){
  g.save();g.translate(540,y);g.scale(scale,scale);g.shadowColor="#ffb73b";g.shadowBlur=22;
  const nodes=[[-290,0],[0,-195],[290,0],[190,-67],[190,128],[52,128],[52,2],[-52,2],[-52,128],[-190,128],[-190,-67]];
  for(let i=1;i<nodes.length;i++){
   let k=Math.min(1,progress*10-i+1);if(k<0)break;
   let [x,z]=nodes[i-1],[a,b]=nodes[i];line(x,z,x+(a-x)*k,z+(b-z)*k,7);
   if(k<1){g.fillStyle="white";g.beginPath();g.arc(x+(a-x)*k,z+(b-z)*k,13,0,7);g.fill();}
  }g.restore();
 }
 function frame(t){
  g.fillStyle=glow;g.fillRect(0,0,1080,1920);
  const open=ease((t-3)/1.4),out=ease((t-9)/1.1);
  if(open>0){
   g.save();g.globalAlpha=1-out;
   const available=clips.filter(x=>x.photo?x.media.naturalWidth:x.media.readyState>=1);
   const current=available[Math.min(available.length-1,Math.floor(Math.max(0,t-4)*available.length/5.4))];
   if(active!==current?.media)stopClip();
   if(current&&!current.photo&&!active){active=current.media;active.currentTime=0;active.play().catch(()=>{});}
   if(current&&(current.photo||current.media.readyState>=2)){
    const image=current.media,w=image.videoWidth||image.naturalWidth,h=image.videoHeight||image.naturalHeight;
    const k=Math.min(1080/w,1150/h);
    g.save();g.beginPath();g.rect(0,0,1080,1150);g.clip();g.drawImage(image,540-w*k/2,575-h*k/2,w*k,h*k);g.restore();
    const fade=g.createLinearGradient(0,630,0,1150);fade.addColorStop(0,"transparent");fade.addColorStop(1,dark);g.fillStyle=fade;g.fillRect(0,630,1080,520);
   }else{roof(630,1.08,1);text("JameenGhar",905,98,gold);}
   text(label,1160,39,gold,6);text(p.locality||p.title,1290,92);text(p.city||"",1374,54,gold,5);
   line(350,1434,730,1434);text(amount,1570,112);g.restore();
  }
  if(open<1){
   for(const sign of [-1,1]){
    g.save();g.translate(sign*open*550,0);g.beginPath();g.rect(sign<0?0:540,0,541,1920);g.clip();
    g.fillStyle=glow;g.fillRect(0,0,1080,1920);
    for(let i=0;i<13;i++)line(540+sign*i*45,0,540+sign*i*45,460-i*i*2,1);
    line(540,460,540+sign*540,135,5);line(540,1480,540+sign*540,1780,5);
    brand(t,865);g.globalAlpha=ease((t-1.8)/1);
    text("P R E S E N T S",1270,35,white,7);g.restore();
   }
  }
  if(out>0){g.save();g.globalAlpha=out;brand(3,690);line(290,1000,790,1000);text("Arrange a site visit",1170,75);text("MESSAGE US",1310,36,gold,9);g.restore()}
  for(let i=0;i<115;i++){g.globalAlpha=.36+.3*Math.sin(t*2+i);g.fillStyle=gold;g.fillRect((i*719)%1080,1920-((i*353+t*(12+i%23))%1920),i%4+1,i%4+1)}
  g.globalAlpha=1;g.strokeStyle=gold;g.lineWidth=2;g.strokeRect(32,32,1016,1856);g.strokeRect(43,43,994,1834);
 }
 let raf;
 function play(rec){
  stopClip();cancelAnimationFrame(raf);const start=performance.now();
  function draw(now){const t=(now-start)/1000;frame(t);if(t<13&&c.isConnected)raf=requestAnimationFrame(draw);else{stopClip();if(rec)rec.stop()}}
  draw(start);
 }
 replay.onclick=()=>play();play();
 save.onclick=()=>{
  try{
   const mimeType=["video/mp4;codecs=avc1.42E028","video/mp4","video/webm"].find(m=>MediaRecorder.isTypeSupported(m));
   if(!mimeType)throw Error("Use Chrome to export.");
   const stream=c.captureStream(30),rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:6000000}),chunks=[];
   rec.ondataavailable=e=>chunks.push(e.data);
   rec.onstop=()=>{
    stream.getTracks().forEach(t=>t.stop());save.disabled=replay.disabled=false;msg.textContent="";
    if(!c.isConnected||!chunks.length)return;
    const link=document.createElement("a");link.href=URL.createObjectURL(new Blob(chunks,{type:mimeType}));link.download="JameenGhar-preview."+(mimeType.includes("mp4")?"mp4":"webm");link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   };
   rec.start();save.disabled=replay.disabled=true;msg.textContent="Recording…";play(rec);
  }catch(e){msg.textContent=e.message}
 };
}
