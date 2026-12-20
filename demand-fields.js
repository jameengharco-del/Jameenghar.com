import {createDemandMap} from "./demand-map.js?v=location-2";
import {attachLocalitySearch} from "./locality-search.js";

export function mountDemandFields(root) {
  root.innerHTML = `<div class="demand-fields">
    <div><label>Purpose</label><select data-field="purpose" required><option value="">Select</option><option>Buy</option><option>Rent</option><option>Sell</option></select></div>
    <div><label>Property type</label><select data-field="propertyType" required><option value="">Select</option><option>Flat</option><option>House</option><option>Plot</option><option>Villa</option><option>Commercial</option><option>Other</option></select></div>
    <div><label>Approximate size</label><input data-field="size" type="number" min="1" max="100000000" step="any" required></div>
    <div><label>Size unit</label><select data-field="sizeUnit"><option>sq ft</option><option>sq yd</option><option>gaj</option><option>acre</option></select></div>
    <div class="demand-full"><label>Approximate budget / expected price (₹)</label><input data-field="budget" type="number" min="1" max="1000000000000" step="1" required></div>
    <div class="demand-full"><label>Nearby locality / city</label><input data-field="locationLabel" maxlength="60" placeholder="e.g. Vaishali Nagar, Jaipur" required><p class="demand-note">Locality only. Avoid a house number, phone or email.</p></div>
    <div class="demand-full"><button type="button" class="demand-secondary" data-map-open>Choose nearby location on map</button>
      <button type="button" class="demand-secondary" data-geo>Use my approximate location</button>
      <div data-map hidden style="margin-top:8px"></div><p class="demand-note" data-map-status>Choose a nearby area on the map. Only an approximate pin is shared.</p>
    </div>
  </div>`;
  const field = name => root.querySelector('[data-field="' + name + '"]');
  root.querySelectorAll("label").forEach(label => {
    const control = label.nextElementSibling;
    if (control?.matches("input,select")) control.setAttribute("aria-label", label.textContent);
  });
  const mapRoot = root.querySelector("[data-map]"), status = root.querySelector("[data-map-status]");
  let cell = null, map = null;
  function selected(value) {
    cell = value;
    status.textContent = cell ? "Nearby area selected. Drag the pin or tap to adjust." : "Search a locality or choose a nearby pin.";
  }
  function showMap() {
    mapRoot.hidden = false;
    if (!map) map = createDemandMap(mapRoot, {cell, onSelect: selected});
  }
  const search = attachLocalitySearch(field("locationLabel"), {
    onFocus(lat, lng, label) { showMap(); map.focusArea(lat, lng); status.textContent = "Near " + label + " · Drag the pin to adjust."; },
    onClear() { if (map) map.clearSelection(); },
    onMessage(message) { status.textContent = message; }
  });
  root.querySelector("[data-map-open]").onclick = showMap;
  root.querySelector("[data-geo]").onclick = () => {
    if (!navigator.geolocation) { status.textContent = "Location is unavailable. Select an area on the map."; return; }
    status.textContent = "Waiting for location permission…";
    navigator.geolocation.getCurrentPosition(position => {
      showMap(); map.focusArea(position.coords.latitude, position.coords.longitude);
    }, () => { status.textContent = "Location unavailable. Choose an area on the map."; }, {timeout: 10000, maximumAge: 60000});
  };
  return {
    read() {
      const data = Object.fromEntries(["purpose", "propertyType", "sizeUnit", "locationLabel"].map(k => [k, field(k).value.trim()]));
      data.size = Number(field("size").value); data.budget = Number(field("budget").value);
      if (!["Buy", "Rent", "Sell"].includes(data.purpose) || !["Flat", "House", "Plot", "Villa", "Commercial", "Other"].includes(data.propertyType) ||
          !["sq ft", "sq yd", "gaj", "acre"].includes(data.sizeUnit) || !(data.size > 0 && data.size <= 100000000) ||
          !(Number.isSafeInteger(data.budget) && data.budget > 0 && data.budget <= 1000000000000) ||
          data.locationLabel.length < 2 || /@|[0-9]{7,}|[\r\n]/.test(data.locationLabel)) throw new Error("Please enter valid demand details and a nearby locality.");
      if (!cell) { showMap(); throw new Error("Please select a nearby pin on the map."); }
      return {...data, ...cell};
    },
    reset() {
      search.reset(); if (map) map.destroy(); map = null; cell = null; mapRoot.hidden = true;
      root.querySelectorAll("[data-field]").forEach(el => { if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = ""; });
      status.textContent = "Choose a nearby area on the map. Only an approximate pin is shared.";
    }
  };
}

