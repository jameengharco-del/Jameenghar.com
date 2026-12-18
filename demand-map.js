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
export function createDemandMap(root, {cell = null, readOnly = false, initialZoom = 5, onSelect = () => {}} = {}) {
  root.classList.add("demand-map");
  root.replaceChildren();
  const tiles = document.createElement("div"); tiles.className = "demand-map-tiles";
  const marker = document.createElement("div"); marker.className = "demand-map-marker";
  marker.innerHTML = `<svg viewBox="0 0 32 40" width="30" height="38" aria-hidden="true"><path d="M16 1C7.7 1 2 7.2 2 15c0 10 14 23 14 23s14-13 14-23C30 7.2 24.3 1 16 1Z" fill="#087b51" stroke="white" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="white"/></svg>`;
  const controls = document.createElement("div"); controls.className = "demand-map-controls";
  const plus = document.createElement("button"), minus = document.createElement("button");
  plus.type = minus.type = "button"; plus.textContent = "+"; minus.textContent = "−";
  plus.setAttribute("aria-label", "Zoom in"); minus.setAttribute("aria-label", "Zoom out");
  controls.append(plus, minus);
  const credit = document.createElement("a"); credit.className = "demand-map-credit";
  credit.href = "https://www.openstreetmap.org/copyright"; credit.target = "_blank"; credit.rel = "noopener";
  credit.textContent = "© OpenStreetMap contributors";
  root.append(tiles, marker, controls, credit);
  let selected = cell, center = cell ? [cell.latCell / 100, cell.lngCell / 100] : [26.9124, 75.7873];
  let zoom = cell ? 12 : initialZoom, drag = null;
  const events = new AbortController();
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
    marker.hidden = !selected;
    if (selected) {
      let [mx, my] = toWorld(selected.latCell / 100, selected.lngCell / 100, zoom);
      const size = TILE * count;
      if (mx - cx > size / 2) mx -= size;
      if (cx - mx > size / 2) mx += size;
      marker.style.left = (mx - left) + "px"; marker.style.top = (my - top) + "px";
    }
  }
  function changeZoom(delta) { zoom = clamp(zoom + delta, 3, 17); render(); }
  plus.onclick = () => changeZoom(1); minus.onclick = () => changeZoom(-1);
  root.addEventListener("pointerdown", e => {
    if (e.target.closest("button,a")) return;
    drag = {x: e.clientX, y: e.clientY, world: toWorld(...center, zoom), moved: false};
    root.setPointerCapture(e.pointerId);
  }, {signal: events.signal});
  root.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (drag.moved) { center = fromWorld(drag.world[0] - dx, drag.world[1] - dy, zoom); render(); }
  }, {signal: events.signal});
  root.addEventListener("pointerup", e => {
    if (!drag) return;
    if (!drag.moved && !readOnly) {
      const rect = root.getBoundingClientRect(), [cx, cy] = toWorld(...center, zoom);
      selected = approximateCell(...fromWorld(cx + e.clientX - rect.left - rect.width / 2,
        cy + e.clientY - rect.top - rect.height / 2, zoom));
      onSelect(selected);
    }
    drag = null; render();
  }, {signal: events.signal});
  root.addEventListener("pointercancel", () => { drag = null; }, {signal: events.signal});
  const observer = new ResizeObserver(render); observer.observe(root); render();
  return {
    select(next) { selected = next; center = [next.latCell / 100, next.lngCell / 100]; zoom = 12; onSelect(next); render(); },
    moveTo(lat, lng, nextZoom = 10) { selected = null; center = [lat, lng]; zoom = clamp(nextZoom, 3, 17); onSelect(null); render(); },
    refresh: render,
    destroy() { events.abort(); observer.disconnect(); images.clear(); root.replaceChildren(); }
  };
}
