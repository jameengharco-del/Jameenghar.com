// JameenGhar reception. All dimensions in metres, positive depth away from visitor.
const page=location.pathname.split('/').pop().split('.')[0]||'index'
const names={index:location.search.includes('buyer=1')?'Buyer dashboard':'Property search',admin:'Management',crm:'CRM',construction:'Construction','construction-khata':'Site Khata','daybnb-admin':'Stay management',daybnb:'Stays','seller-dashboard':'Seller dashboard','seller-onboarding':'Seller registration','smart-matching':'Smart matching'}
const portal=names[page]||'Information'
const host=document.createElement('jg-reception')
document.body.prepend(host)
const ui=host.attachShadow({mode:'open'})
ui.innerHTML=`<style>
:host{display:block;position:relative;font:14px system-ui;color:#193645}
*{box-sizing:border-box}button,a{font:600 14px system-ui;border:1px solid #c9cec9;background:#fffdf8;color:#193645;text-decoration:none;border-radius:14px;padding:12px 16px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px}
button:hover,a:hover{background:#e4eef0}button:focus-visible,a:focus-visible{outline:3px solid #bd792a}
.bar{display:flex;align-items:center;justify-content:center;background:#183441;color:white;gap:16px;padding:6px;font-size:12px}
.bar button{font-size:12px;color:#ffe2ac;background:transparent;padding:4px 12px;border:1px solid #ffffff50;border-radius:30px}
dialog{position:fixed;inset:0;margin:0;background:#f2eee6;padding:0;width:100%;height:100%;max-width:none;max-height:none;border:0;color:#193645;overflow:auto}
canvas{display:block;width:100%;height:100%;position:absolute;inset:0}
nav{position:relative;display:flex;justify-content:space-between;padding:clamp(12px,3vw,38px);align-items:center}
img{width:140px;max-height:60px;object-fit:contain;background:white;border-radius:14px;padding:7px}
article{position:absolute;right:5%;top:50%;transform:translateY(-50%);width:min(355px,38%);padding:26px;border-radius:24px;background:#fffef9ed;box-shadow:0 22px 64px #26353028;border:1px solid white;backdrop-filter:blur(16px)}
small{letter-spacing:3px;font-weight:700;color:#866332}h2{font:normal clamp(26px,3vw,40px)/1.12 Georgia;margin:10px 0 18px}section{display:grid;gap:8px}section>*:first-child{background:#183441;color:white}section>*:after{content:'↗'}p{margin:0}
@media(max-width:740px),(max-height:530px){article{top:auto;transform:none;bottom:12px;right:3%;width:94%;padding:15px}section{grid-template-columns:1fr 1fr}h2{font-size:23px;margin:4px 0 10px}section>*{font-size:12px;padding:10px}nav{padding:10px}img{width:110px}}
@media(max-height:420px){article{position:relative;margin:20px 0 0 auto;width:55%}small{display:none}}
@media print{:host{display:none}}
</style><div class="bar"><span></span><button>3D Office ↗</button></div>
<dialog aria-labelledby="welcome"><canvas aria-hidden="true"></canvas><nav><img src="./jameenghar-logo.webp" alt="JameenGhar"><button>Skip →</button></nav><article><small>JAMEENGHAR</small><h2 id="welcome">Welcome to our office</h2><p>Walking to reception…</p><section></section></article></dialog>`
const get=s=>ui.querySelector(s), modal=get('dialog'), scene=get('canvas'), menu=get('section')
get('span').textContent='JameenGhar  /  '+portal
const compact=matchMedia('(max-width:740px),(max-height:530px)')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function draw(canvas,t,mini=false){
 const c=canvas.getContext('2d'),W=canvas.clientWidth,H=canvas.clientHeight
 if(!W||!H||!c)return
 const d=Math.min(devicePixelRatio,1.6)
 if(canvas.width!==Math.round(W*d)||canvas.height!==Math.round(H*d)){canvas.width=Math.round(W*d);canvas.height=Math.round(H*d)}
 c.setTransform(d,0,0,d,0,0)
 const slim=!mini&&compact.matches,scale=Math.min(W/(mini?8:slim?5.8:13),H/(mini?5.5:slim?10:7.6))
 const cam=6.8*t-5,angle=.24-.34*t,cos=Math.cos(angle),sin=Math.sin(angle)
 function pt(x,z,h=0){
  const depth=(z-cam)*cos+x*sin,k=scale*11/Math.max(2,11+depth*.86-h*.42)
  return [W*(mini||slim?.5:.32)+((x*cos-(z-cam)*sin)*k),H*(mini?.68:slim?.49:.64)-(depth*.46+h*.89)*k,k]
 }
 function path(points,fill,edge){
  c.beginPath();for(const p of points)c.lineTo(...pt(...p).slice(0,2));c.closePath();c.fillStyle=fill;c.fill()
  if(edge){c.strokeStyle=edge;c.lineWidth=.8;c.stroke()}
 }
 function slab(x,z,h,w,l,color,edge){path([[x,z,h],[x+w,z,h],[x+w,z+l,h],[x,z+l,h]],color,edge)}
 function box(x,z,h,w,l,b,color,top='#fffaf1',edge){
  const a=x+w,y=h+b,r=z+l,s=pt(x,z)[0]<pt(x,r)[0]?a:x
  path([[s,z,h],[s,r,h],[s,r,y],[s,z,y]],color)
  path([[s,z,h],[s,r,h],[s,r,y],[s,z,y]],'#23334130')
  path([[x,z,h],[a,z,h],[a,z,y],[x,z,y]],color,edge)
  slab(x,z,y,w,l,top)
 }
 function oval(x,z,h,w,b,color,tilt=0){
  const [u,v,k]=pt(x,z,h);c.beginPath();c.ellipse(u,v,w*k,b*k,tilt,0,7);c.fillStyle=color;c.fill()
 }
 function line(a,b,w,color){
  const [x,y,k]=pt(...a);c.beginPath();c.moveTo(x,y);c.lineTo(...pt(...b).slice(0,2));c.strokeStyle=color;c.lineWidth=w*k;c.lineCap='round';c.stroke()
 }
 function label(x,z,h,size,str,color){
  const [u,v,k]=pt(x,z,h),[a,b]=pt(x+1,z,h)
  c.save();c.translate(u,v);c.rotate(Math.atan2(b-v,a-u));c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font='600 '+size*k+'px system-ui';c.fillText(str,0,0);c.restore()
 }
 function plant(x,z){
  oval(x,z,0,.56,.18,'#34393120')
  box(x-.28,z-.27,0,.56,.54,.58,'#c3bbae','#74634c')
  for(let i=0;i<15;i++){
   const a=Math.sin(i*41),b=.75+i*.053
   line([x,z,.54],[x+a*.36,z,b],.016,'#566a47')
   oval(x+a*.36,z,b,.088,.31,['#476951','#83a16a','#375642','#668558'][i%4],a*.9)
  }
 }
 const ink='#233e4c',oak='#c89863',skin='#bb805e',glass='#96c6d02f'
 function person(x,z,y,shirt,step,front){
  const leg='#253348',swing=Math.sin(step)*.29
  oval(x,z,y,.38,.125,'#142c3936')
  for(const i of [-1,1]){
   const a=x+i*.104,r=z+i*swing,f=y+.07+Math.max(0,-i*Math.cos(step))*(step?.12:0)
   line([a,z,y+.84],[a,r+.07,y+.45],.166,leg);line([a,r+.07,y+.45],[a,r,f],.128,leg)
   line([a,r-.035,f],[a,r+.12,f],.126,'#372f2a')
   line([x+i*.2,z,y+1.32],[x+i*.26,z-i*swing*.56,y+.99],.124,shirt)
   line([x+i*.26,z-i*swing*.56,y+.99],[x+i*.26,z-i*swing,y+.78],.089,skin)
  }
  line([x,z,y+.95],[x,z,y+1.27],.387,shirt)
  oval(x,z,y+1.34,.244,.118,shirt)
  oval(x,z,y+1.57,.151,.197,skin);oval(x,z,y+(front?1.71:1.62),.163,front?.1:.175,'#292728')
  if(front)for(const i of [-1,1])oval(x+i*.061,z,y+1.56,.012,.016,ink)
 }
 c.fillStyle='#f7f3eb';c.fillRect(0,0,W,H)
 for(let j=-8;j<14;j+=2)for(let i=-14;i<14;i+=2)slab(i,j,j< -4?-.42:0,2,2,j< -4?'#ded9d1':'#f4f0e8','#dbd6cc')
 box(-14,12,0,28,.2,4,'#e0ddcf')
 for(let i=-10;i<=10;i+=2)box(i,11.9,.6,1.9,.04,3.2,'#d7e6ea')
 for(const z of [9,6])for(const x of [-6,-3,0,3,6]){
  slab(x-1,z-.2,.01,2.2,1.6,'#42332319')
  box(x-.31,z+.97,.32,.62,.2,.89,'#587269')
  person(x,z+.78,-.08,x===0?'#915444':'#48657e',0,true)
  for(const i of [-.87,.87])box(x+i,z,0,.07,.65,.76,ink)
  box(x-1,z,.76,2,.86,.09,oak,'#ecc99d')
  box(x-.04,z+.3,.84,.08,.1,.28,ink);box(x-.38,z+.25,1,.76,.1,.45,'#313b41')
 }
 for(let x=-10;x<10;x+=2)box(x,4.8,0,2,.03,2.9,glass,'#53696c','#59767c88')
 for(const x of [-5,5]){plant(x,4);plant(x,-2)}
 slab(-2.8,.95,.01,5.6,2.7,'#382b1a12')
 person(0,3.39,-.08,'#364458',0,true)
 box(-2.24,2.2,0,4.48,.84,.98,'#fdf8ea')
 for(let x=-2.19;x<2.2;x+=.128)box(x,2.16,0,.058,.05,.98,oak)
 box(-2.4,2.06,.98,4.8,1.08,.12,oak,'#efcd9e')
 box(.38,2.08,.29,1.78,.06,.48,ink)
 label(1.27,2.06,.53,.137,'R E C E P T I O N','#ffebc6')
 box(.41,2.6,1.1,.08,.1,.24,ink);box(.08,2.52,1.24,.77,.1,.43,'#31414a')
 for(const i of [-1,1])plant(i*3,2.5)
 for(let i=2;i>=0;i--)box(-2.6,-4.96+i*.32,-.42,5.2,.32,.14*(i+1),'#cabfab')
 const z=-6.6+7.58*t,y=Math.min(0,Math.max(-.42,(z+4)*.43))
 const visitor=()=>{person(0,z,y,'#487ca7',t===1?0:t*32,false);if(t<.67){oval(0,z,y+2.1,.29,.145,ink);label(0,z,y+2.1,.104,'YOU','white')}}
 if(z> -3.8)visitor()
 if(t<.78){
 c.save();c.globalAlpha=Math.min(1,(.78-t)*8)
 for(const i of [-1,1]){
  const x=i<0?-12:2
  box(x,-3.82,0,10,.11,3.1,glass,'#a68854','#78919788')
  box(i*2-.08,-3.84,0,.16,.22,3.1,ink)
  const u=i*Math.min(2,t*7)-(i<0?2:0)
  box(u,-3.93,0,2,.05,2.63,'#93bbc34d','#bba06d','#68828c')
  box(u+(i<0?1.87:.1),-4,.8,.04,.04,.78,ink)
  plant(i*2.85,-3.4)
 }
 box(-2.15,-4,2.63,4.3,.28,.62,ink,'#cda976','#ceab72')
 label(0,-4.02,2.94,.25,'JameenGhar   /   OFFICE','#ffedca')
 c.restore()
 }
 if(z<=-3.8)visitor()
}

let frame,progress=1
function close(){modal.close()}
function options(){
 menu.replaceChildren()
 function button(title,action){
  const b=document.createElement('button');b.textContent=title
  b.onclick=()=>{close();action?.()};menu.append(b)
 }
 function link(title,url){
  const a=document.createElement('a');a.textContent=title;a.href=url;menu.append(a)
 }
 const visible=id=>document.getElementById(id)?.getClientRects().length
 function control(id,title){
  if(visible(id))button(title,()=>document.getElementById(id).click())
 }
 if(page==='crm'&&visible('showWorkspace')){
  control('showWorkspace','My workspace');control('showUniverse','Leads Universe')
 }else if(visible('loginEmail')){
  button('Sign in',()=>document.getElementById('loginEmail').focus())
  control('showRegister','Create account')
 }else button(page==='index'?'Continue to '+portal:'Open '+portal)
 if(page==='index'&&!location.search.includes('buyer=1')){
  control('postSection','List property');link('Buyer dashboard','./?buyer=1');link('Seller dashboard','./seller-dashboard.html')
 }else{
  link('Find property','./index.html')
  if(menu.children.length<3)link('Seller dashboard','./seller-dashboard.html')
  if(page!=='crm')link('CRM','./crm.html')
  else link('Smart matching','./smart-matching.html')
 }
}
function arrive(){
 get('h2').textContent='How can I help you?';get('p').hidden=true
 get('nav button').textContent='Continue →';options()
}
function start(){
 if(modal.open||!modal.showModal)return
 modal.showModal()
 get('h2').textContent='Welcome to our office';get('p').hidden=false
 get('nav button').textContent='Skip →';menu.replaceChildren()
 const begin=performance.now()
 function tick(now){
  progress=reduced.matches?1:Math.min(1,Math.max(0,(now-begin)/3400))
  draw(scene,progress)
  if(progress<1)frame=requestAnimationFrame(tick)
  else arrive()
 }
 tick(begin)
}
modal.onclose=()=>cancelAnimationFrame(frame)
get('nav button').onclick=close
get('.bar button').onclick=start
const art=document.querySelector('.hero-art')
if(page==='index'&&art){
 const picture=document.createElement('canvas')
 picture.style.cssText='width:100%;height:100%;position:absolute;inset:0'
 const open=document.createElement('button')
 open.type='button';open.style.cssText='position:absolute;bottom:12px;right:12px;background:#183441;color:white;border:0;padding:12px 18px;border-radius:30px;cursor:pointer'
 open.textContent='Visit our 3D office ↗';open.onclick=start
 art.replaceChildren(picture,open);art.setAttribute('aria-label','JameenGhar reception')
 new ResizeObserver(()=>draw(picture,1,true)).observe(art)
}
new ResizeObserver(()=>{if(modal.open)draw(scene,progress)}).observe(scene)
const watch=new MutationObserver(()=>{if(modal.open&&progress===1)options()})
for(const el of document.querySelectorAll('#authCard,#loginBox,#universePanel,#loginPanel'))watch.observe(el,{attributes:true,attributeFilter:['hidden','style','class']})
const key='jg-visit:'+portal
try{
 if(new URLSearchParams(location.search).get('tour')==='1'||(names[page]&&!location.hash&&!sessionStorage.getItem(key)&&!reduced.matches&&(!location.search||location.search==='?buyer=1')&&!document.querySelector('dialog[open]')&&document.activeElement===document.body)){
  start();sessionStorage.setItem(key,'1')
 }
}catch{close()}
