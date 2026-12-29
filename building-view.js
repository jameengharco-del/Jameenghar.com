// Local 3D massing study. Only the two approved listing photographs enter the public viewer.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const floorsFrom=t=>{const m=t.match(/\bG\s*\+\s*(\d{1,2})\b/i);return m?clamp(+m[1]+1,1,60):null}
export function building(parent,{front='',inside='',title='',ratio=1,editor=false,sample=false}={}){
 const host=document.createElement('div');parent.append(host)
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 *{box-sizing:border-box}section{margin:14px 0;border:1px solid #d8cfbc;border-radius:20px;overflow:hidden;background:#fffaf1;color:#182f43;font:14px/1.45 system-ui;text-align:left}
 header,footer{padding:16px}header{display:flex;align-items:center;justify-content:space-between;gap:8px}b{font:23px Georgia}
 .stage{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 75%,#465769,#122236 70%);height:clamp(310px,47vh,490px);perspective:1050px;touch-action:none;cursor:grab}
 .scene,.mass,.level,.plan{position:absolute;transform-style:preserve-3d;transform-origin:0 0}
 .scene{left:50%;top:50%}.surface{position:absolute;backface-visibility:hidden;box-shadow:inset 0 0 0 1px #172d4329;overflow:hidden}
 .side{background:repeating-linear-gradient(90deg,#395568 0 12px,#182e40 12px 17px,#c19b67 17px 19px,#1e374a 19px 32px)}
 .surface img,.surface canvas{width:100%;height:100%;display:block}
 .tools,.inputs{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.inputs{margin-top:12px}button,select,input{font:inherit;max-width:100%;accent-color:#9c682d}button,select{padding:9px 12px;border-radius:10px;color:#153349;background:white;border:1px solid #b9c2c8;cursor:pointer}
 button[aria-pressed=true],button:hover{background:#18364b;color:white}label{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 small{display:block;margin-top:9px;color:#536071;font-size:12px}.badge{position:absolute;top:14px;left:16px;color:#ffe0a6;font:600 11px system-ui;letter-spacing:2px}
 .photo{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#101e2c} [hidden]{display:none!important}
 </style><section><header><b>Building explorer</b><button type="button" id="reset">Reset view</button></header>
 <div class="stage"><div class="scene"></div><img class="photo" alt="Interior photograph" hidden><div class="badge"></div></div>
 <footer><div class="tools"><button type="button" id="outside">Exterior</button><button type="button" id="cut">Floor cut</button><button type="button" id="room">Interior photo</button><button type="button" id="over">Top view</button></div>
 <div class="inputs"><label>Levels incl. ground <select id="count"></select></label><label>View <select id="level"></select></label><label>Rotate <input type="range" id="spin" min="-180" max="180" value="-28"></label><label>Zoom <input type="range" id="zoom" min="60" max="180" value="100"></label></div>
 <div id="edit"><div class="inputs"><label>Optional catalogue floor plan <input type="file" accept="image/png,image/jpeg,image/webp" id="file"></label><label hidden id="sensitivity">Wall threshold <input type="range" min="20" max="190" value="90" id="threshold"></label></div><small>Use a cropped, black-on-white plan image. Check the detected walls. Text and furniture may also be raised. The plan stays on this device.</small></div>
 <small role="status"></small><small>Illustration only · Estimated shape, roof, sides and heights. No verified dimensions, unit availability or room layout. Drag to turn and tilt.</small></footer></section>`
 const get=s=>root.querySelector(s),stage=get('.stage'),scene=get('.scene'),count=get('#count'),level=get('#level'),spin=get('#spin'),zoom=get('#zoom')
 let mode='outside',pitch=-19,plan=null,mask=null,aspect=1.3,warning='',source=floorsFrom(title)
 get('#edit').hidden=!editor
 for(let i=1;i<=60;i++)count.add(new Option(i,i))
 count.value=source||3
 function levels(){
  level.replaceChildren()
  for(let i=0;i<+count.value;i++)level.add(new Option(i?'Floor '+i:'Ground',i))
  level.value=+count.value-1
 }
 levels()
 function face(w,h,x,y,z,rx,ry,color,cls=''){
  const f=document.createElement('div');f.className='surface '+cls
  f.style.cssText='width:'+w+'px;height:'+h+'px;left:'+(x-w/2)+'px;top:'+(y-h/2)+'px;transform:translateZ('+z+'px) rotateX('+rx+'deg) rotateY('+ry+'deg);background-color:'+color
  scene.append(f);return f
 }
 function picture(face,url){const img=new Image();img.src=url;img.alt='';face.append(img);return img}
 function rotate(){scene.style.transform='rotateX('+pitch+'deg) rotateY('+spin.value+'deg) scale3d('+[zoom.value/100,zoom.value/100,zoom.value/100].join(',')+')'}
 function render(){
  const n=+count.value,cut=mode==='cut',visible=cut?+level.value+1:n
  const dr=clamp(plan?plan.height/plan.width:ratio||1,.35,2)
  const hr=front?clamp(1/aspect,.25,5):clamp(n*.29,.29,4)
  const w=Math.min(stage.clientWidth*.68,stage.clientHeight*.75)/Math.max(1.25,dr,hr+.35),d=w*dr,h=w*hr,step=h/n,base=visible*step/2,top=base-visible*step
  scene.replaceChildren()
  get('.photo').hidden=mode!=='room';get('#room').hidden=!inside
  scene.hidden=mode==='room'
  get('.badge').textContent=mode==='room'?'PHOTO':(sample&&!front&&!plan?'SAMPLE':'ESTIMATE')+'  /  '+(cut?level.selectedOptions[0].text.toUpperCase():n+' LEVELS')
  get('[role=status]').textContent=warning||(plan?'Plan overlay · same layout assumed for all levels.':(source===n?'Level count from listing title.':'Illustrative level count. Adjust to match the building.')+(front?' Front photo fitted to facade.':' Sample facade.')+' Floor cut shows the shell only.')
  for(const id of ['outside','cut','room'])get('#'+id).setAttribute('aria-pressed',mode===id)
  face(w+35,d+35,0,base+2,0,90,0,'#a7a394')
  for(let i=0;i<visible;i++){
   const y=base-step*(i+.5)
   for(const sign of [-1,1])face(d,step,sign*w/2,y,0,0,90*sign,'#304456','side')
   face(w,step,0,y,-d/2,0,180,'#304456','side')
   if(!front)face(w,step,0,y,d/2,0,0,'#304456','side')
   if(step>4){
    face(w+6,d+6,0,y-step/2,0,90,0,'#d4c6b1')
    face(w+6,2,0,y-step/2,d/2+3,0,0,'#e9ce9e')
    for(const sign of [-1,1])face(d+6,2,sign*(w/2+3),y-step/2,0,0,sign*90,'#bda585')
   }
  }
  if(front){const img=picture(face(w,step*visible,0,base-step*visible/2,d/2+4,0,0,'#736854'),front);img.style.height=n/visible*100+'%';img.style.position='absolute';img.style.bottom='0'}
  const roof=face(w,d,0,top-.5,0,90,0,cut?'#f4e6ca':'#83939c')
  if(cut&&plan){
   const layer=(f,c)=>{const copy=c.cloneNode();copy.getContext('2d').drawImage(c,0,0);f.append(copy)}
   layer(roof,plan)
   for(let i=1;i<=18;i++)layer(face(w,d,0,top-1-i*w/210,0,90,0,'transparent'),mask)
  }
  rotate()
 }
 function view(next){mode=next;pitch=mode==='cut'?-56:-19;render()}
 for(const id of ['outside','cut','room'])get('#'+id).onclick=()=>view(id)
 count.onchange=()=>{levels();render()};level.onchange=()=>view('cut')
 spin.oninput=zoom.oninput=rotate
 get('#reset').onclick=()=>{spin.value=-28;zoom.value=100;view('outside')}
 get('#over').onclick=()=>{spin.value=0;view('cut');pitch=-89;rotate()}
 let last
 stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);last=e}
 stage.onpointermove=e=>{if(!last||!stage.hasPointerCapture(e.pointerId))return;spin.value=((+spin.value+e.clientX-last.clientX+540)%360)-180;pitch=clamp(pitch+e.clientY-last.clientY,-89,-3);last=e;rotate()}
 stage.onlostpointercapture=()=>last=null
 function photos(a,b){
  front=a;inside=b;warning='';get('.photo').removeAttribute('src');if(b)get('.photo').src=b
  if(a){const img=new Image();img.onload=()=>{if(front===a){aspect=img.width/img.height;render()}};img.onerror=()=>{if(front===a){front='';warning='Photo unavailable · sample facade';render()}};img.src=a}
  view('outside')
 }
 function walls(){
  mask=plan.cloneNode();const ctx=mask.getContext('2d');ctx.drawImage(plan,0,0)
  const pixels=ctx.getImageData(0,0,mask.width,mask.height),a=pixels.data
  for(let i=0;i<a.length;i+=4){if((a[i]+a[i+1]+a[i+2])/3>+get('#threshold').value)a[i+3]=0;else{a[i]=120;a[i+1]=76;a[i+2]=41}}
  ctx.putImageData(pixels,0,0);view('cut')
 }
 get('#threshold').onchange=walls
 get('#file').onchange=async e=>{
  const file=e.target.files[0];plan=mask=null;get('#sensitivity').hidden=true;warning=''
  if(!file){render();return}
  try{
   if(file.size>12e6||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error()
   const im=await createImageBitmap(file);if(file!==get('#file').files[0]){im.close();return}
   const k=512/Math.max(im.width,im.height);plan=document.createElement('canvas')
   plan.width=Math.max(1,Math.round(im.width*k));plan.height=Math.max(1,Math.round(im.height*k))
   const ctx=plan.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,plan.width,plan.height);ctx.drawImage(im,0,0,plan.width,plan.height);im.close()
   get('#sensitivity').hidden=false;walls()
  }catch{plan=null;warning='Choose a JPG, PNG or WebP under 12 MB.';render()}
 }
 photos(front,inside)
 if(editor){
  const a=document.querySelector('#propertyFrontPhoto'),b=document.querySelector('#propertyInteriorPhoto'),t=document.querySelector('input[name=title]')
  let urls=[]
  function refresh(){
   urls.filter(Boolean).forEach(u=>URL.revokeObjectURL(u))
   urls=[a,b].map(el=>el?.files[0]?URL.createObjectURL(el.files[0]):'')
   if(urls[0]&&parent.closest('details'))parent.closest('details').open=true
   photos(...urls)
  }
  for(const el of [a,b])el?.addEventListener('change',refresh)
  t?.addEventListener('change',()=>{source=floorsFrom(t.value);if(source){count.value=source;levels();render()}})
  for(const name of ['plotLength','plotWidth'])document.querySelector('[name='+name+']')?.addEventListener('change',()=>{
   ratio=+document.querySelector('[name=plotLength]').value/+document.querySelector('[name=plotWidth]').value||1;render()
  })
  a?.form?.addEventListener('reset',()=>setTimeout(()=>{plan=mask=null;source=null;count.value=3;levels();get('#file').value='';get('#sensitivity').hidden=true;refresh()},0))
  refresh()
 }
 let width=0
 const observer=new ResizeObserver(()=>{if(stage.clientWidth!==width){width=stage.clientWidth;render()}})
 observer.observe(stage)
 return ()=>observer.disconnect()
}
const mount=document.getElementById('modelStudio')
if(mount)building(mount,{editor:true,sample:true})
