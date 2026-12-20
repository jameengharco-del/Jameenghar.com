import {parseGoogleMapsPin} from "./property-location.js";
import {createDemandMap} from "./demand-map.js?v=seven-1";
import {attachLocalitySearch} from "./locality-search.js";

export function mountVisitorFields(basics, place) {
  basics.innerHTML = `<div class="visitor-basics">
    <div class="visitor-label">I want to</div>
    <div class="visitor-purpose" role="group" aria-label="Purpose">
      ${["Buy", "Rent"].map((p, i) => `<button type="button" data-purpose="${p}" aria-pressed="${i === 0}">${p}</button>`).join("")}
    </div>
    <label>Property type<select data-type required><option value="">Select type</option><option>Flat</option><option>House</option><option>Plot</option><option>Villa</option><option>Commercial</option><option>Other</option></select></label>
    <div class="visitor-pair"><label>Approx. size<input data-size type="number" min="1" max="100000000" step="any" placeholder="e.g. 1200" required></label>
    <label>Unit<select data-unit><option>sq ft</option><option>sq yd</option><option>gaj</option><option>acre</option></select></label></div>
    <div class="visitor-dimensions" data-dimensions hidden>
      <div class="visitor-pair"><label>Length<input data-length type="number" min="0.01" max="100000" step="any" placeholder="e.g. 40"></label>
      <label>Width<input data-width type="number" min="0.01" max="100000" step="any" placeholder="e.g. 30"></label></div>
      <label>Dimension unit<select data-dimension-unit><option value="ft">Feet</option><option value="m">Metres</option><option value="yd">Yards</option></select></label>
    </div>
    <div class="visitor-pair"><label><span data-budget-label>Budget</span><input data-budget type="number" min="0.000001" step="any" placeholder="e.g. 50" required></label>
    <label>Amount unit<select data-budget-unit><option value="100000">Lakh ₹</option><option value="10000000">Crore ₹</option><option value="1">Rupees ₹</option></select></label></div>
  </div>`;
  place.innerHTML = `<div class="visitor-place">
    <label>Preferred locality<input data-locality maxlength="60" placeholder="Search locality, e.g. Sanganer, Jaipur" required></label>
    <div class="visitor-map-head"><span>Drop a nearby pin</span><div><button type="button" data-city-toggle>City</button> <button type="button" data-geo>◎ My location</button></div></div>
    <select data-city hidden aria-label="Move map to city"><option value="">Choose a city</option></select>
    <div data-map></div><a class="visitor-google-link" data-google-area href="https://www.google.com/maps/search/?api=1&amp;query=Jaipur" target="_blank" rel="noopener noreferrer">Open area in Google Maps ↗</a><details class="visitor-pin-import"><summary>Use a Google Maps pin link</summary><label>Full Google Maps link<input data-pin-link type="url" placeholder="https://www.google.com/maps/…"></label><button type="button" data-pin-load>Load nearby pin</button></details><p class="demand-note" data-map-status>Search a locality, then drag the pin or tap nearby.</p>
    <small class="locality-credit">Locality data by <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a></small>
  </div>`;
  const b = s => basics.querySelector(s), p = s => place.querySelector(s);
  const cities = {Jaipur:[26.9124,75.7873], Delhi:[28.6139,77.209], Gurugram:[28.4595,77.0266], Noida:[28.5355,77.391],
    Mumbai:[19.076,72.8777], Pune:[18.5204,73.8567], Ahmedabad:[23.0225,72.5714], Bengaluru:[12.9716,77.5946],
    Hyderabad:[17.385,78.4867], Chennai:[13.0827,80.2707], Kolkata:[22.5726,88.3639], Lucknow:[26.8467,80.9462], Chandigarh:[30.7333,76.7794]};
  const citySelect = p("[data-city]");
  Object.keys(cities).forEach(city => citySelect.add(new Option(city, city)));
  p("[data-city-toggle]").onclick = () => { citySelect.hidden = !citySelect.hidden; };
  citySelect.onchange = () => {
    if (!cities[citySelect.value]) return;
    showMap(); map.moveTo(...cities[citySelect.value]); citySelect.hidden = true;
  };
  let purpose = "Buy", cell = null, map = null;
  b("[data-type]").onchange = () => { b("[data-dimensions]").hidden = b("[data-type]").value !== "Plot"; };

  basics.querySelectorAll("[data-purpose]").forEach(button => button.onclick = () => {
    purpose = button.dataset.purpose;
    basics.querySelectorAll("[data-purpose]").forEach(el => el.setAttribute("aria-pressed", String(el === button)));
    b("[data-budget-label]").textContent = purpose === "Rent" ? "Monthly budget" : "Budget";
    b("[data-budget-unit]").value = purpose === "Rent" ? "1" : "100000";
    b("[data-budget]").placeholder = purpose === "Rent" ? "e.g. 15000" : "e.g. 50";
  });
  function select(next) {
    cell = next;
    if (!cell) { p("[data-map-status]").textContent = "Tap the map to choose an approximate area."; return; }
    p("[data-map-status]").textContent = "✓ Nearby area selected. Only an approximate area (~1 km) is shared. Drag the pin to adjust.";
  }
  function showMap() {
    if (!map) map = createDemandMap(p("[data-map]"), {cell, initialZoom: 10, onSelect: select});
    else map.refresh();
  }
  const search = attachLocalitySearch(p("[data-locality]"), {
    onFocus(lat, lng, label) { showMap(); map.moveTo(lat, lng, 16);
      p("[data-google-area]").href = "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(label);
      p("[data-map-status]").textContent = "Near " + label + " · Zoom in and tap to select a nearby pin."; },
    onClear() { if (map) map.clearSelection(); },
    onMessage(message) { p("[data-map-status]").textContent = message; }
  });
  p("[data-pin-load]").onclick = () => {
    const pin = parseGoogleMapsPin(p("[data-pin-link]").value.trim());
    if (!pin) { p("[data-map-status]").textContent = "Paste a full Google Maps link containing a pin."; return; }
    showMap(); map.focusArea(pin.lat,pin.lng,17); p("[data-pin-link]").value = "";
    p("[data-map-status]").textContent = "Nearby area selected from the link. Only the rounded area is shared.";
  };
  p("[data-geo]").onclick = () => {
    if (!navigator.geolocation) { p("[data-map-status]").textContent = "Location unavailable. Tap the map instead."; return; }
    p("[data-map-status]").textContent = "Waiting for location permission…";
    navigator.geolocation.getCurrentPosition(pos => {
      showMap(); map.moveTo(pos.coords.latitude, pos.coords.longitude, 16); p("[data-map-status]").textContent = "Map centered on your device. Tap a nearby point to select.";
    }, () => { p("[data-map-status]").textContent = "Location unavailable. Tap the map instead."; }, {timeout: 10000, maximumAge: 60000});
  };
  function readBasics() {
    const propertyType = b("[data-type]").value, size = Number(b("[data-size]").value);
    const sizeUnit = b("[data-unit]").value, budget = Math.round(Number(b("[data-budget]").value) * Number(b("[data-budget-unit]").value));
    if (!propertyType || !(size >= 1 && size <= 100000000) || !(Number.isSafeInteger(budget) && budget > 0 && budget <= 1000000000000))
      throw new Error("Choose a property type and enter a valid size and amount.");
    const data = {purpose, propertyType, size, sizeUnit, budget};
    if (propertyType === "Plot") {
      const length = Number(b("[data-length]").value), width = Number(b("[data-width]").value);
      if ((length || width) && (!(length >= .01 && length <= 100000) || !(width >= .01 && width <= 100000)))
        throw new Error("Enter both plot length and width, or leave both blank.");
      if (length && width) Object.assign(data, {plotLength:length, plotWidth:width, dimensionUnit:b("[data-dimension-unit]").value});
    }
    return data;
  }
  return {showMap, readBasics, read() {
    const data = readBasics(), locationLabel = p("[data-locality]").value.trim();
    if (locationLabel.length < 2 || /@|[0-9]{7,}|[\r\n]/.test(locationLabel)) throw new Error("Enter a locality or city without contact details.");
    if (!cell) throw new Error("Tap the map to select a nearby area.");
    return {...data, locationLabel, ...cell};
  }, reset() {
    b("[data-type]").value = b("[data-size]").value = b("[data-budget]").value = p("[data-locality]").value = "";
    b("[data-purpose=Buy]").click(); b("[data-unit]").selectedIndex = 0;
    b("[data-length]").value = b("[data-width]").value = ""; b("[data-dimensions]").hidden = true;
    search.reset(); if (map) map.destroy(); map = cell = null; p("[data-map-status]").textContent = "Search a locality, then drag the pin or tap nearby.";
  }};
}


