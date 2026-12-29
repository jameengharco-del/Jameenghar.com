
const images={}, $=id=>document.getElementById(id),w=$('world'),v=$('view'),pic=$('pic'),r=$('yaw'),t=$('tilt'),z=$('zoom'),n=$('levels')
function face(a,b,x,y,d,rx,ry,c){
 const e=document.createElement('div');e.className='face '+(c?'':'wall');e.style.cssText='width:'+a+'px;height:'+b+'px;left:'+(x-a/2)+'px;top:'+(y-b/2)+'px;transform:translateZ('+d+'px) rotateX('+rx+'deg) rotateY('+ry+'deg);background-color:'+(c||'#cdad87');w.append(e);return e
}
function block(x,d,a,b,h,c,label){
 for(let i of [-1,1]){face(a,h,x,100-h/2,d+i*b/2,0,i>0?0:180,c);face(b,h,x+i*a/2,100-h/2,d,0,90*i,c)}
 const roof=face(a,b,x,100-h,d,90,0,c||'#f1dcc1')
 if(label){roof.textContent=label;roof.style.cssText+=';text-align:center;color:#544433;font:bold 15px/'+b+'px system-ui'}
}
function build(){w.replaceChildren();block(0,0,548,380,5,'#87a393');block(0,-42,235,196,7,'#538367');block(0,-98,84,48,9,'#62b4bd')
 for(let i of [-1,1]){block(i*194,0,124,342,n.value*18,null,i<0?'B':'A');block(i*92,111,80,120,n.value*18);block(i*53,111,2,120,n.value*18,'#b79373')}
 for(let j=-2;j<=2;j++)for(let i of [-1,1])block(i*99,j*32-36,16,18,16,'#345f49')
 rotate()}
function rotate(){let k=Math.min(v.clientWidth/685,v.clientHeight/540)*z.value/100;w.style.transform='rotateX(-'+t.value+'deg) rotateY('+r.value+'deg) scale3d('+[k,k,k].join(',')+')'}
let keys=['model','top','Floor-layout','01-Front','05-Night','03-Podium','04-Pool','1BHK-plans','2BHK-plans','A8-1438','A5-1547','A11-1698','02-Exterior']
const buttons=[...document.querySelectorAll('button')]
buttons.forEach((button,i)=>button.onclick=()=>{buttons.forEach(b=>b.classList.toggle('on',b===button));w.hidden=i>=2;pic.hidden=i<2;$('tools').style.display=i<2?'flex':'none';if(i>=2)pic.src=images[keys[i]];else{t.value=i?90:26;r.value=i?0:24;rotate()}if(i>6)v.scrollIntoView({block:'center'})})
let last;v.onpointerdown=e=>{v.setPointerCapture(e.pointerId);last=e};v.onpointermove=e=>{if(w.hidden||!v.hasPointerCapture(e.pointerId))return;r.value=((+r.value+e.clientX-last.clientX+540)%360)-180;t.value=+t.value+last.clientY-e.clientY;last=e;rotate()}
n.oninput=build;r.oninput=t.oninput=z.oninput=rotate;window.onresize=rotate;build()
