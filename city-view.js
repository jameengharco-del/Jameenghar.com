import {rankLocalities} from './locality-search.js'
const $=s=>document.querySelector(s)
const hero=$('.hero-grid').parentElement, city=$('#city'),form=$('#searchForm')
const panel=document.createElement('div')
panel.id='cityView'
panel.innerHTML=`<div id="streets" aria-label="3D locality map"></div><div class="areaTools"><strong aria-live="polite"></strong><span role="status">Loading map…</span><div class="choices"></div><div class="actions"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button><button type="button">2D</button><a href="#properties">View listings ↓</a></div></div><div class="credits"><a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://www.geonames.org/">GeoNames</a></div>`
hero.prepend(panel)
hero.classList.add('mapHero')
const status=$('#cityView [role=status]'),title=$('.areaTools strong'),choices=$('.areaTools .choices')
const home=['Jaipur',26.916,75.814,'Jaipur','Rajasthan']
let selected=home,map,seq=0
const label=r=>[...new Set([r[0],r[3],r[4]].filter(Boolean))].join(', ')
title.textContent=label(home)
const pad=()=>({left:innerWidth>850?Math.round(panel.clientWidth*.42):0,right:0,top:0,bottom:50})
function show(row){
 selected=row;title.textContent=label(row);choices.replaceChildren()
 if(map){
  status.textContent='Loading map…'
  const far=map.getCenter().distanceTo([row[2],row[1]])>35000
  map.easeTo({center:[row[2],row[1]],zoom:15.6,padding:pad(),duration:far||matchMedia('(prefers-reduced-motion:reduce)').matches?0:850})

 }else unavailable()
}
const cache=new Map()
async function search(){
 const n=++seq,q=city.value.trim().slice(0,100).toLowerCase().replace(/\s+/g,' ')
 choices.replaceChildren()
 if(!q||q==='jaipur')return show(home)
 status.textContent='Finding area…'
 try{
  const parts=q.split(',').map(s=>s.trim()).filter(Boolean)
  if(parts[0]==='jaipur'&&parts.length===2&&parts[1]!=='rajasthan')parts.reverse()
  const key=parts[0]?.[0]
  if(!key||!/[a-z]/.test(key)){status.textContent='Try a city name in English';return}
  if(!cache.has(key)){
   const res=await fetch('./localities/'+key+'.json')
   if(!res.ok)throw Error()
   cache.set(key,await res.json())
  }
  if(n!==seq)return
  const matches=rankLocalities(cache.get(key),parts.join(','))
  if(!matches.length){status.textContent='Area unavailable · try a nearby city';return}
  if(matches[0].score<=0&&matches[1]?.score!==matches[0].score)return show(matches[0].row)
  status.textContent='Choose an area'
  for(const {row} of matches){
   const b=document.createElement('button');b.textContent=label(row)
   b.onclick=()=>{++seq;show(row)};choices.append(b)
  }
 }catch{if(n===seq)status.textContent='Location search unavailable · retry'}
}
form.addEventListener('submit',e=>{e.preventDefault();search();if(innerWidth<=850)panel.querySelector('#streets').scrollIntoView({block:'center'});else hero.scrollIntoView({block:'start'})})
function unavailable(){status.textContent='3D unavailable';const a=document.createElement('a');a.textContent='Open area map ↗';a.href='https://www.openstreetmap.org/#map=15/'+selected[1]+'/'+selected[2];a.target='_blank';a.rel='noopener';status.append(' ',a)}
const lib=document.createElement('script')
lib.src='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/maplibre-gl.js'
lib.crossOrigin='anonymous'
lib.integrity='sha384-1qC0PnXk2fgMDybOtZF1ui4LM5Sxm7o0TbEkwfxTTVdlZvuNENNGCKUub7d644HP'
lib.onerror=unavailable
lib.onload=()=>{
 try{
 const layer=(source,type,paint)=>({id:source,source:'world','source-layer':source,type,paint})
 const major=['in',['get','class'],['literal',['primary','secondary','motorway','trunk']]]
 map=new maplibregl.Map({container:'streets',center:[selected[2],selected[1]],zoom:15.6,pitch:56,bearing:-24,minZoom:5,maxZoom:19,attributionControl:false,scrollZoom:false,cooperativeGestures:true,style:{
 version:8,sources:{world:{type:'vector',url:'https://tiles.openfreemap.org/planet'}},
 layers:[{type:'background',id:'night',paint:{'background-color':'#101a29'}},
 layer('landuse','fill',{'fill-color':'#182637'}),
 layer('park','fill',{'fill-color':'#194342'}),
 layer('water','fill',{'fill-color':'#245378'}),
 layer('transportation','line',{'line-color':['case',major,'#ffd081','#937856'],'line-width':['interpolate',['linear'],['zoom'],9,.4,16,['case',major,4,1.4],19,10]}),
 layer('building','fill-extrusion',{'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],5],0,'#977557',10,'#f0cb88',40,'#ffedbe'],'fill-extrusion-height':['coalesce',['get','render_height'],5],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.93})]}})
 map.setPadding(pad())
 map.on('idle',()=>{if(status.textContent==='Loading map…')status.textContent=''})
 
 map.on('error',()=>{if(map.getSource('world')&&!map.isSourceLoaded('world'))unavailable()})
 new ResizeObserver(()=>{map.resize();map.setPadding(pad())}).observe(panel)
 const [plus,minus,tilt]=panel.querySelectorAll('.actions button')
 plus.onclick=()=>map.zoomIn();minus.onclick=()=>map.zoomOut()
 tilt.onclick=()=>{const flat=map.getPitch()>1;map.easeTo({pitch:flat?0:56});tilt.textContent=flat?'3D':'2D'}
 }catch{unavailable()}
}
document.head.append(lib)
