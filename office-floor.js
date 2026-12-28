import {roles} from './office-core.js?v=hq1'
export function floor(c,pick){
 const ctx=c.getContext('2d'),pi=Math.PI
 c.width=1800;c.height=1120;ctx.scale(2,2)
 const points=[0,-3,-1,1,3,-3,3,-3,-1,1,3].map((x,i)=>[x*104,i===0?-204:i<5?-98:i<7?40:190])
 const names=['Manager','Sales','Match','Review','Visits','CRM','Marketing','Tech','Finance','Site','Assistant']
 const project=(x,y,z)=>[450+x*(1+z/1800),314+z*.84-y*(1+z/1800)]
 function face(color,...v){ctx.beginPath();for(const p of v)ctx.lineTo(...project(...p));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 function block(x,y,z,w,h,d,a,b){
 const l=x-w/2,r=x+w/2,f=z+d/2,t=z-d/2,u=y+h
 face(b,[l,y,f],[r,y,f],[r,u,f],[l,u,f])
 const side=x>0?l:r
 face(b,[side,y,t],[side,y,f],[side,u,f],[side,u,t])
 face(a,[l,u,t],[r,u,t],[r,u,f],[l,u,f])
 }
 function oval(x,y,z,w,h,col){ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(...project(x,y,z),w,h,0,0,2*pi);ctx.fill()}
 function text(s,x,y,size,color){ctx.textAlign='center';ctx.font='600 '+size+'px system-ui';ctx.fillStyle=color;ctx.fillText(s,x,y)}
 function desk([x,z],i){
 oval(x,0,z,66,20,'#09132066')
 block(x,0,z+22,106,22,32,'#566e80','#27384d')
 block(x,22,z+22,119,5,39,'#dec7a0','#917459')
 block(x+24,27,z+15,31,20,5,'#8ea2b1','#142438')
 block(x+24,30,z+18,25,13,1,'#bad9ed','#40617b')
 block(x,27,z+30,29,2,10,'#f1f3e9','#8e9495')
 block(x-39,27,z+16,11,10,11,roles[i][4],'#8d9fa9')
 }
 let selected=0,mix=0,raf,busy=[],hits=[]
 const bg=document.createElement('canvas');bg.width=c.width;bg.height=c.height
 function room(){
 ctx.fillStyle='#0a1424';ctx.fillRect(0,0,900,560)
 block(0,-13,0,770,13,526,'#40556b','#1b2b40')
 for(let x=-350;x<=350;x+=50)face('#536579',[x,0,-263],[x+.7,0,-263],[x+.7,0,262],[x,0,262])
 for(let z=-250;z<263;z+=50)block(0,0,z,770,.2,.7,'#52657a','#52657a')
 block(0,0,-263,770,109,5,'#acbcc5','#1c3049')
 for(let x=-350;x<=350;x+=70){
 block(x,8,-257,64,88,3,'#cadae8','#7ca4ba')
 for(let j=-2;j<=2;j++)block(x+j*12,8,-253,11,18+23*Math.abs(Math.sin(x+j)),2,'#8faac1','#53798f')
 }
 block(0,0,-250,240,98,5,'#e6c993','#14263b')
 text('J A M E E N G H A R',450,39,15,'#f4d7a6')
 for(const x of [-350,350])for(const z of [-186,130]){
 block(x,0,z,24,26,24,'#ddd1b8','#ae936f')
 for(let i=-2;i<=2;i++)oval(x+i*6,39-3*Math.abs(i),z,8,15,i%2?'#51a49a':'#287d77')
 }
 oval(0,0,46,216,82,'#244057')
 oval(0,0,46,196,73,'#345772')
 points.forEach(desk)
 block(0,0,46,223,24,53,'#213549','#182b43')
 block(0,24,46,260,6,74,'#e6d3b5','#ae895c')
 oval(0,31,46,29,14,'#21374d');oval(0,32,46,19,8,'#6cdacf')
 bg.getContext('2d').drawImage(c,0,0)
 }
 room()
 function draw(now){
 ctx.drawImage(bg,0,0,900,560)
 hits=[]
 const agents=points.map(([x,z],i)=>{
 const a=2*pi*i/roles.length-pi/2
 return {i,x:x*(1-mix)+Math.cos(a)*178*mix,z:z*(1-mix)+(46+Math.sin(a)*93)*mix}
 }).sort((a,b)=>a.z-b.z)
 for(const {x,z,i} of agents){
 const active=selected===i||selected===roles.length,col=roles[i][4]
 const stride=mix>0&&mix<1?Math.sin(now/58)*5:0
 oval(x,0,z,20,7,'#07152470')
 for(const d of [-1,1])block(x+d*6,0,z+d*stride,9,21,10,'#22394b','#18253b')
 block(x,19,z,26,24,15,col,col)
 for(const d of [-1,1])block(x+d*15,21,z-d*stride,5,18,7,col,col)
 oval(x,51,z,11,13,['#c8875b','#f0bf92','#a86748'][i%3])
 oval(x,58,z-1,12,7,'#263044')
 for(const d of [-1,1])oval(x+d*4,51,z+2,1.3,1.5,'#292336')
 if(mix===0){
 block(x,0,z+22,106,22,32,'#566e80','#27384d')
 block(x,22,z+22,119,5,39,'#dec7a0','#917459')
 block(x+24,27,z+15,31,20,5,'#8ea2b1','#142438')
 block(x+24,30,z+18,25,13,1,'#bad9ed','#40617b')
 block(x,27,z+30,29,2,10,'#f1f3e9','#8e9495')
 block(x-39,27,z+16,11,10,11,roles[i][4],'#8d9fa9')
 }
 const [u,v]=project(x,0,z)
 const side=mix>.7&&[2,3,8,9].includes(i)
 const tx=u+(side?Math.sign(x)*78:0)
 const py=mix>.7?(side?v-27:z<20?v-79:v+24):v+42
 const label=busy.includes(i)?'• '+names[i]:names[i]
 const w=Math.max(76,label.length*9+18)
 ctx.fillStyle=active?'#ffda9e':'#102238';ctx.beginPath();ctx.roundRect(tx-w/2,py-15,w,24,9);ctx.fill()
 text(label,tx,py+2,14,active?'#14283e':'#eef6ff')
 hits.push({i,u,v,py,tx})
 }
 }
 function tick(now){
 const target=selected===roles.length?1:0
 mix=matchMedia('(prefers-reduced-motion: reduce)').matches?target:mix+Math.sign(target-mix)*Math.min(.045,Math.abs(target-mix))
 draw(now)
 if(mix!==target)raf=requestAnimationFrame(tick)
 }
 c.onclick=e=>{
 const b=c.getBoundingClientRect(),x=(e.clientX-b.left)*900/b.width,y=(e.clientY-b.top)*560/b.height
 const h=hits.slice().reverse().find(h=>(Math.abs(x-h.tx)<47&&Math.abs(y-h.py)<14)||(Math.abs(x-h.u)<42&&y>h.v-68&&y<h.v+20))
 if(h)pick(h.i);else if(Math.abs(x-450)<130&&Math.abs(y-328)<40)pick(roles.length)
 }
 return {set(n,ids=[]){selected=n;busy=ids;cancelAnimationFrame(raf);tick(performance.now())},stop(){cancelAnimationFrame(raf)}}
}