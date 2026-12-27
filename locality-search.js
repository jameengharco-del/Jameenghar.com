// Search the same-origin GeoNames locality index without sending typed queries
// to a geocoding service. Coordinates are used only to centre the map.
const cache = new Map();
const jaipur = [
 ["Sanganer",26.8238,75.7793,"Jaipur","Rajasthan"],
 ["Jagatpura",26.8245,75.8225,"Jaipur","Rajasthan"],
 ["Mansarovar",26.8641,75.7627,"Jaipur","Rajasthan"],
 ["Malviya Nagar",26.8541,75.8110,"Jaipur","Rajasthan"],
 ["Vaishali Nagar",26.9135,75.7400,"Jaipur","Rajasthan"],
 ["C-Scheme",26.9110,75.7990,"Jaipur","Rajasthan"],
 ["Tonk Road",26.8520,75.8040,"Jaipur","Rajasthan"],
 ["Pratap Nagar",26.8050,75.8150,"Jaipur","Rajasthan"],
 ["Gopalpura",26.8750,75.7980,"Jaipur","Rajasthan"],
 ["Sitapura",26.7880,75.8270,"Jaipur","Rajasthan"],
 ["Ajmer Road",26.8910,75.7350,"Jaipur","Rajasthan"],
 ["Chitrakoot",26.9040,75.7280,"Jaipur","Rajasthan"],
 ["Shyam Nagar",26.8990,75.7760,"Jaipur","Rajasthan"],
 ["Vaishali",26.9135,75.7400,"Jaipur","Rajasthan"],
 ["Jhotwara",26.9400,75.7500,"Jaipur","Rajasthan"],
 ["Murlipura",26.9650,75.7560,"Jaipur","Rajasthan"],
 ["Amer",26.9855,75.8513,"Jaipur","Rajasthan"],
 ["Sitavari",26.8450,75.8460,"Jaipur","Rajasthan"],
 ["Sodala",26.9030,75.7730,"Jaipur","Rajasthan"],
 ["Raja Park",26.8930,75.8320,"Jaipur","Rajasthan"],
 ["Bapu Nagar",26.8750,75.8100,"Jaipur","Rajasthan"],
 ["Shastri Nagar",26.9430,75.8000,"Jaipur","Rajasthan"],
 ["Vidhyadhar Nagar",26.9490,75.7930,"Jaipur","Rajasthan"],
 ["Jagat Pura",26.8245,75.8225,"Jaipur","Rajasthan"],
 ["Mansarover",26.8641,75.7627,"Jaipur","Rajasthan"]
];
const normalize = value => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
function distance(a, b) {
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j-1]+1, row[j]+1, row[j-1]+(a[i-1] === b[j-1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function rankLocalities(rows, query) {
  const parts = query.split(",").map(normalize); if(parts.length===1 && parts[0].endsWith(" jaipur")){parts[0]=parts[0].slice(0,-7);parts.push("jaipur");} const [name, ...rest] = parts, context = rest.join(" ").trim();
  if (name.length < 2) return [];
  const matches = [], seen = new Set();
  for (const row of rows) {
    const [label, lat, lng, district, state] = row, key = normalize(label);
    if (!key || Math.abs(key.length-name.length) > Math.max(25, name.length)) continue;
    const area = normalize(district + " " + state);
    if (context && !context.split(" ").every(part => area.includes(part))) continue;
    let score;
    if (key === name) score = 0;
    else if (key.startsWith(name)) score = 10 + Math.min(key.length-name.length, 20) / 10;
    else if (name.length >= 5 && Math.abs(key.length-name.length) <= 2) {
      const edits = distance(name, key); if (edits > (name.length >= 8 ? 2 : 1)) continue;
      score = 20 + edits;
    } else continue;
    const id = key + "|" + normalize(district) + "|" + normalize(state);
    if (seen.has(id)) continue;
    if (normalize(district)==="jaipur" && (!context || context.includes("jaipur"))) score -= 2;
    seen.add(id); matches.push({row, score});
  }
  return matches.sort((a,b) => a.score-b.score || a.row[0].localeCompare(b.row[0])).slice(0, 8);
}
async function fetchShard(url){
 for(let n=0;n<3;n++){
  if(n)await new Promise(done=>setTimeout(done,250*2**n+Math.random()*150));
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(7000)});
   if(response.status<500||n===2)return response;
  }catch(error){if(n===2||navigator.onLine===false)throw error}
 }
}
async function loadShard(letter) {
  if (!cache.has(letter)) cache.set(letter, fetchShard(new URL(`./localities/${letter}.json`, import.meta.url))
    .then(r => { if (!r.ok) throw new Error("Locality search unavailable"); return r.json(); })
    .catch(error => { cache.delete(letter); throw error; }));
  return cache.get(letter);
}
// Resolve only an unambiguous public locality, never an exact property address.
export async function resolvePublicLocality(locality, city) {
  const name = normalize(locality || city || ""), context = normalize(city || "");
  if (!name || !/^[a-z]/.test(name)) return null;
  const rows = await loadShard(name[0]);
  let candidates = rows.filter(row => normalize(row[0]) === name);
  if (context) candidates = candidates.filter(row => normalize(row[3]) === context || normalize(row[4]) === context);
  if (candidates.length !== 1) return null;
  const [,lat,lng] = candidates[0];
  return Number.isFinite(lat) && Number.isFinite(lng) ? {lat,lng} : null;
}
let instance = 0;
export function attachLocalitySearch(input, {onFocus, onClear, onMessage = () => {}, getContext = () => ""}) {
  const list = document.createElement("div"); list.className = "locality-results";
  list.id = "locality-results-" + (++instance); list.hidden = true; list.setAttribute("role", "listbox");
  (input.closest("label") || input).insertAdjacentElement("afterend", list);
  input.setAttribute("autocomplete", "off"); input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list"); input.setAttribute("aria-controls", list.id); input.setAttribute("aria-expanded", "false");
  let timer, revision = 0, results = [], active = -1, auto = null;
  const label = row => [row[0], row[3] || row[4]].filter((v,i,a) => v && a.indexOf(v) === i).join(", ");
  function close() { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; }
  function focus(row) { onFocus(row[1], row[2], label(row)); }
  function choose(row) {
    input.value = label(row).slice(0, 60); auto = null; ++revision; close(); focus(row);
  }
  function render() {
    list.replaceChildren();
    results.forEach(({row}, i) => {
      const option = document.createElement("button"); option.type = "button"; option.id = list.id + "-" + i;
      option.setAttribute("role", "option"); option.setAttribute("aria-selected", "false");
      option.textContent = label(row) + (row[4] && !label(row).includes(row[4]) ? " · " + row[4] : "");
      option.onpointerdown = e => e.preventDefault(); option.onclick = () => choose(row); list.append(option);
    });
    list.hidden = !results.length; input.setAttribute("aria-expanded", String(!!results.length));
  }
  input.addEventListener("input", () => {
    clearTimeout(timer); const current = ++revision, query = input.value.trim(); auto = null; results = []; close(); onClear();
    const first = normalize(query)[0];
    if (!first || !/[a-z]/.test(first) || query.length < 2) return;
    timer = setTimeout(async () => {
      try {
        let rows = [];
        try { rows = await loadShard(first); } catch {}
        if (current !== revision) return;
        const local = jaipur.filter(row => normalize(row[0]).startsWith(normalize(query.split(",")[0])));
        const localKeys = new Set(local.map(row => normalize(row[0])+"|jaipur"));
        rows = [...local, ...rows.filter(row => !localKeys.has(normalize(row[0])+"|"+normalize(row[3])))];
        if (!rows.length) { onMessage("Search unavailable. Move the map manually."); return; }
        const context=String(getContext()||"").trim();
        results = context&&!query.includes(",") ? rankLocalities(rows, query+", "+context) : rankLocalities(rows, query);
        if(!results.length) results=rankLocalities(rows,query); render();
        const best = results[0], unique = best && (!results[1] || results[1].score > best.score);
        if (unique && best.score <= 0) {
          auto = best.row; focus(best.row);
        } else if (!results.length) onMessage("No match yet. Choose a city or move the map manually.");
      } catch { if (current === revision) onMessage("Search unavailable. Move the map manually."); }
    }, 220);
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Escape") { close(); return; }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && results.length && !list.hidden) {
      e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      [...list.children].forEach((el,i) => el.setAttribute("aria-selected", String(i === active)));
      input.setAttribute("aria-activedescendant", list.children[active].id);
    } else if (e.key === "Enter" && results.length && !list.hidden) {
      e.preventDefault(); choose(results[active < 0 ? 0 : active].row);
    }
  });
  input.addEventListener("blur", () => {
    clearTimeout(timer); ++revision;
    if (auto) { input.value = label(auto).slice(0, 60); auto = null; }
    close();
  });
  return {reset() { clearTimeout(timer); ++revision; auto = null; results = []; close(); }};
}


