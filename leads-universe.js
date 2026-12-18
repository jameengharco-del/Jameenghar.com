import {collection, query, orderBy, limit, onSnapshot, getDocs, startAfter} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {createDemandMap} from "./demand-map.js";

export function initLeadsUniverse(db) {
  const panel = document.getElementById("universePanel"), feed = document.getElementById("universeFeed");
  const list = document.getElementById("universeList"), status = document.getElementById("universeStatus");
  const more = document.getElementById("universeMore"), universe = document.getElementById("showUniverse");
  const workspace = document.getElementById("showWorkspace");
  let stop = null, cursor = null, maps = [], generation = 0, loading = false;
  const base = () => [orderBy("createdAt", "desc")];
  function clearMaps() { maps.forEach(m => m.destroy()); maps = []; }
  function card(d) {
    const root = document.createElement("article"); root.className = "universe-card";
    const title = document.createElement("h3"); title.textContent = d.creatorName + " · Email verified"; root.append(title);
    const summary = document.createElement("p");
    summary.textContent = d.purpose + " · " + d.propertyType + " · " + d.size + " " + d.sizeUnit;
    const details = document.createElement("p");
    details.textContent = "Budget / price ₹" + Number(d.budget).toLocaleString("en-IN") + " · " + d.locationLabel;
    const date = document.createElement("p"); date.className = "demand-note";
    date.textContent = (d.source === "crm" ? "Dashboard" : "Website") + " · " + (d.createdAt?.toDate?.().toLocaleString("en-IN") || "Just now");
    const button = document.createElement("button"); button.type = "button"; button.className = "demand-secondary"; button.textContent = "View approximate map";
    const map = document.createElement("div"); map.hidden = true;
    let instance = null;
    button.onclick = () => {
      map.hidden = !map.hidden;
      button.textContent = map.hidden ? "View approximate map" : "Hide map";
      if (!map.hidden && !instance) {
        instance = createDemandMap(map, {cell: {latCell: d.latCell, lngCell: d.lngCell}, readOnly: true});
        maps.push(instance);
      }
    };
    root.append(summary, details, date, button, map); return root;
  }
  function render(snap) {
    clearMaps(); list.replaceChildren(...snap.docs.map(d => card(d.data())));
    cursor = snap.docs.at(-1) || null;
    more.hidden = snap.size < 40;
    status.textContent = snap.empty ? "No open verified demands yet." : "Latest verified demands";
  }
  function show() {
    panel.hidden = false; feed.hidden = false; document.body.classList.add("universe-mode");
    universe.setAttribute("aria-pressed", "true"); workspace.setAttribute("aria-pressed", "false");
    if (stop) return;
    status.textContent = "Loading Leads Universe…";
    const current = ++generation;
    stop = onSnapshot(query(collection(db, "marketDemands"), ...base(), limit(40)), snap => {
      if (current === generation) render(snap);
    }, error => { if (current === generation) status.textContent = "Could not load leads: " + error.message; });
  }
  function work() {
    feed.hidden = true; document.body.classList.remove("universe-mode");
    universe.setAttribute("aria-pressed", "false"); workspace.setAttribute("aria-pressed", "true");
    if (stop) stop(); stop = null; generation++; clearMaps();
  }
  function hide() { work(); panel.hidden = true; list.replaceChildren(); }
  universe.onclick = show; workspace.onclick = work;
  more.onclick = async () => {
    if (!cursor || loading) return;
    loading = true; more.disabled = true;
    const current = generation;
    try {
      const snap = await getDocs(query(collection(db, "marketDemands"), ...base(), startAfter(cursor), limit(40)));
      if (current !== generation) return;
      list.append(...snap.docs.map(d => card(d.data()))); cursor = snap.docs.at(-1) || cursor; more.hidden = snap.size < 40;
    } catch (error) { status.textContent = "Could not load more leads: " + error.message; }
    finally { loading = false; more.disabled = false; }
  };
  return {show, hide};
}
