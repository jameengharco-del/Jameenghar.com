// Small interactive map using on-demand OpenStreetMap tiles. Stored positions
// are whole hundredths of a degree, so a precise pin never leaves the form.
const TILE = 256;
const MAX_LAT = 85.05112878;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const wrap = (n, size) => ((n % size) + size) % size;
export function toWorld(lat, lng, zoom) {
  const size = TILE * 2 ** zoom;
  const sin = Math.sin(clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI / 180);
  return [(lng + 180) / 360 * size, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size];
}
export function fromWorld(x, y, zoom) {
  const size = TILE * 2 ** zoom;
  return [Math.atan(Math.sinh(Math.PI * (1 - 2 * clamp(y, 0, size) / size))) * 180 / Math.PI,
    wrap(x, size) / size * 360 - 180];
}
export function approximateCell(lat, lng) {
  return {latCell: Math.round(clamp(lat, -85, 85) * 100), lngCell: Math.round(clamp(lng, -180, 180) * 100)};
}
export function createDemandMap(root, {cell = null, readOnly = false, precise = false, radiusMeters = 0, initialZoom = 5, onSelect = () => {}} = {}) {
  root.classList.add("demand-map");
  root.tabIndex = 0; root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Location map. Use arrow keys to pan, plus or minus to zoom, and Enter to select the centre.");
  root.replaceChildren();
  const tiles = document.createElement("div"); tiles.className = "demand-map-tiles";
  const marker = document.createElement("div"); marker.className = "demand-map-marker";
  marker.innerHTML = `<svg viewBox="0 0 32 40" width="30" height="38" aria-hidden="true"><path d="M16 1C7.7 1 2 7.2 2 15c0 10 14 23 14 23s14-13 14-23C30 7.2 24.3 1 16 1Z" fill="#087b51" stroke="white" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="white"/></svg>`;
  const radius = document.createElement("div"); radius.className = "property-area-radius"; radius.hidden = true;
  const controls = document.createElement("div"); controls.className = "demand-map-controls";
  const plus = document.createElement("button"), minus = document.createElement("button");
  plus.type = minus.type = "button"; plus.textContent = "+"; minus.textContent = "−";
  plus.setAttribute("aria-label", "Zoom in"); minus.setAttribute("aria-label", "Zoom out");
  controls.append(plus, minus);
  const tools = document.createElement("div"); tools.className = "demand-map-tools";
  const expand = document.createElement("button"); expand.type="button"; expand.textContent="⛶ Expand map"; expand.setAttribute("aria-label","Expand map"); tools.append(expand);
  const message = document.createElement("span"); message.className="demand-map-message"; message.setAttribute("role","status"); message.hidden=true;
  let locate=null;
  if(!readOnly){locate=document.createElement("button");locate.type="button";locate.textContent="◎ Locate me";tools.append(locate);}
  let dialog=null,placeholder=null;
  expand.onclick=()=>{
    if(dialog)return;
    dialog=document.createElement("dialog");dialog.className="demand-map-dialog";
    const close=document.createElement("button");close.type="button";close.textContent="Done";close.className="demand-map-close";
    const heading=document.createElement("div");heading.className="demand-map-dialog-head";heading.append(document.createTextNode("Location map"),close);
    placeholder=document.createComment("map position");root.before(placeholder);document.body.append(dialog);dialog.append(heading,root);
    close.onclick=()=>dialog.close();dialog.addEventListener("close",()=>{placeholder.replaceWith(root);dialog.remove();dialog=null;placeholder=null;render();expand.focus();},{once:true});
    dialog.showModal();render();
  };
  if(locate)locate.onclick=()=>{
    if(!navigator.geolocation){message.hidden=false;message.textContent="Device location is unavailable. Search or move the map.";return;}
    locate.disabled=true;message.hidden=false;message.textContent="Waiting for location permission…";
    navigator.geolocation.getCurrentPosition(pos=>{locate.disabled=false;message.hidden=false;message.textContent="Map centered on your device. Tap the map to choose a pin.";center=[pos.coords.latitude,pos.coords.longitude];zoom=14;render();},()=>{locate.disabled=false;message.textContent="Location unavailable. Search or move the map.";},{timeout:10000,maximumAge:60000});
  };
  const credit = document.createElement("a"); credit.className = "demand-map-credit";
  credit.href = "https://www.openstreetmap.org/copyright"; credit.target = "_blank"; credit.rel = "noopener";
  credit.textContent = "© OpenStreetMap contributors";
  root.append(tiles, radius, marker, controls, tools, message, credit);
  // The visible pin may move freely. Only the rounded area is sent to onSelect.
  let selected = cell ? [cell.latCell / 100, cell.lngCell / 100] : null;
  let center = selected ? [...selected] : [26.9124, 75.7873];
  let zoom = cell ? 12 : initialZoom, drag = null;
  const events = new AbortController();
  const pointers = new Map(); let pinch = null;
  const images = new Map();
  function render() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    const [cx, cy] = toWorld(...center, zoom), left = cx - w / 2, top = cy - h / 2;
    const count = 2 ** zoom, used = new Set();
    for (let x = Math.floor(left / TILE); x <= Math.floor((left + w) / TILE); x++) {
      for (let y = Math.max(0, Math.floor(top / TILE)); y <= Math.min(count - 1, Math.floor((top + h) / TILE)); y++) {
        const key = zoom + "/" + x + "/" + y; used.add(key);
        let img = images.get(key);
        if (!img) {
          img = document.createElement("img"); img.alt = ""; img.draggable = false;
          img.src = "https://tile.openstreetmap.org/" + zoom + "/" + wrap(x, count) + "/" + y + ".png";
          tiles.append(img); images.set(key, img);
        }
        img.style.transform = "translate(" + Math.round(x * TILE - left) + "px," + Math.round(y * TILE - top) + "px)";
      }
    }
    for (const [key, img] of images) if (!used.has(key)) { img.remove(); images.delete(key); }
    marker.hidden = !selected || radiusMeters > 0;
    radius.hidden = !selected || !radiusMeters;
    if (selected && radiusMeters) {
      const [rx, ry] = toWorld(...selected, zoom);
      const metersPerPixel = 156543.03392 * Math.cos(selected[0] * Math.PI / 180) / 2 ** zoom;
      const diameter = 2 * radiusMeters / metersPerPixel;
      Object.assign(radius.style, {left:(rx-left)+"px",top:(ry-top)+"px",width:diameter+"px",height:diameter+"px"});
    }
    if (selected) {
      let [mx, my] = toWorld(...selected, zoom);
      const size = TILE * count;
      if (mx - cx > size / 2) mx -= size;
      if (cx - mx > size / 2) mx += size;
      marker.style.left = (mx - left) + "px"; marker.style.top = (my - top) + "px";
    }
  }
  function changeZoom(delta) { zoom = clamp(zoom + delta, 3, 19); render(); }
  function pointAt(x, y) {
    const rect = root.getBoundingClientRect(), [cx, cy] = toWorld(...center, zoom);
    return fromWorld(cx + x - rect.left - rect.width / 2, cy + y - rect.top - rect.height / 2, zoom);
  }
  function publish() { if (selected && !readOnly) onSelect(precise ? {lat:selected[0],lng:selected[1]} : approximateCell(...selected)); }
  plus.onclick = () => changeZoom(1); minus.onclick = () => changeZoom(-1);
  const separation = () => {
    const [a,b] = [...pointers.values()]; return Math.hypot(a[0]-b[0], a[1]-b[1]);
  };
  root.addEventListener("wheel", e => {
    if (document.activeElement !== root && !e.ctrlKey) return;
    e.preventDefault();
    const next = clamp(zoom + (e.deltaY < 0 ? 1 : -1), 3, 19);
    if(next===zoom)return;
    const rect=root.getBoundingClientRect(), dx=e.clientX-rect.left-rect.width/2, dy=e.clientY-rect.top-rect.height/2;
    const [wx,wy]=toWorld(...center,zoom), scale=2**(next-zoom);
    center=fromWorld((wx+dx)*scale-dx,(wy+dy)*scale-dy,next);zoom=next;render();
  }, {passive:false,signal:events.signal});
  root.addEventListener("pointerdown", e => {
    if (e.target.closest("button,a")) return;
    root.focus({preventScroll:true});
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    root.setPointerCapture(e.pointerId);
    if (pointers.size === 2) { pinch = {distance: separation(), zoom}; drag = null; return; }
    if (pointers.size > 2) return;
    const rect = root.getBoundingClientRect();
    const [cx, cy] = toWorld(...center, zoom);
    let pinHit = false, pinOffset = [0, 0];
    if (selected && !readOnly) {
      const [px, py] = toWorld(...selected, zoom);
      pinHit = Math.abs(e.clientX - (rect.left + rect.width / 2 + px - cx)) < 23 &&
        Math.abs(e.clientY - (rect.top + rect.height / 2 + py - cy - 16)) < 32;
      pinOffset = [e.clientX - (rect.left + rect.width / 2 + px - cx), e.clientY - (rect.top + rect.height / 2 + py - cy)];
    }
    drag = {x: e.clientX, y: e.clientY, world: toWorld(...center, zoom), moved: false, pinHit, pinOffset};
  }, {signal: events.signal});
  root.addEventListener("pointermove", e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pointers.size >= 2 && pinch.distance > 0) {
      zoom = clamp(Math.round(pinch.zoom + Math.log2(separation() / pinch.distance)), 3, 19); render(); return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (drag.moved) {
      if (drag.pinHit) selected = pointAt(e.clientX - drag.pinOffset[0], e.clientY - drag.pinOffset[1]);
      else center = fromWorld(drag.world[0] - dx, drag.world[1] - dy, zoom);
      render();
    }
  }, {signal: events.signal});
  root.addEventListener("pointerup", e => {
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
    if (!drag) return;
    if (!readOnly && (drag.pinHit || !drag.moved)) {
      selected = drag.pinHit ? pointAt(e.clientX - drag.pinOffset[0], e.clientY - drag.pinOffset[1]) : pointAt(e.clientX, e.clientY); publish();
    }
    drag = null; render();
  }, {signal: events.signal});
  root.addEventListener("pointercancel", e => { pointers.delete(e.pointerId); drag = pinch = null; }, {signal: events.signal});
  root.addEventListener("keydown", e => {
    if (e.target !== root) return;
    const delta = {ArrowLeft:[-80,0], ArrowRight:[80,0], ArrowUp:[0,-80], ArrowDown:[0,80]}[e.key];
    if (delta) { e.preventDefault(); const [x,y] = toWorld(...center, zoom); center = fromWorld(x+delta[0], y+delta[1], zoom); render(); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); changeZoom(1); }
    else if (e.key === "-") { e.preventDefault(); changeZoom(-1); }
    else if (e.key === "Enter" && !readOnly) { e.preventDefault(); selected = [...center]; publish(); render(); }
  }, {signal: events.signal});
  const observer = new ResizeObserver(render); observer.observe(root); render();
  return {
    select(next) { selected = [next.latCell / 100, next.lngCell / 100]; center = [...selected]; zoom = 12; publish(); render(); },
    focusArea(lat, lng, nextZoom = 14) { selected = [lat, lng]; center = [...selected]; zoom = clamp(nextZoom, 3, 19); publish(); render(); },
    clearSelection() { selected = null; onSelect(null); render(); },
    moveTo(lat, lng, nextZoom = 10) { selected = null; center = [lat, lng]; zoom = clamp(nextZoom, 3, 19); onSelect(null); render(); },
    refresh: render,
    destroy() { if(dialog)dialog.close(); events.abort(); observer.disconnect(); images.clear(); root.replaceChildren(); }
  };
}



