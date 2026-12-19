export function scorePair(req, prop, km, nearby = false) {
  const checks = [];
  const add = (name, matched, weight, detail) => checks.push({name, matched: !!matched, weight, detail});
  const rt = String(req.propertyType || "").toLowerCase(), pt = String(prop.propertyType || "").toLowerCase();
  add("Property type", rt === pt || rt === "other" || pt === "other", 20, req.propertyType + " / " + prop.propertyType);
  const price = Number(prop.askingPrice || 0), min = Number(req.budgetMin || 0), max = Number(req.budgetMax || 0);
  add("Budget", price >= min && price <= max, 20, "₹" + price.toLocaleString("en-IN"));
  const units = String(req.areaUnit || "").toLowerCase() === String(prop.areaUnit || "").toLowerCase();
  const area = Number(prop.area || 0);
  add("Area", units && area >= Number(req.areaMin || 0) && area <= Number(req.areaMax || 0), 15, String(prop.area) + " " + prop.areaUnit);
  const rm = String(req.transactionType || "buy").toLowerCase(), pm = String(prop.transactionType || "sale").toLowerCase();
  add("Sale / Rent", rm === "buy" && pm === "sale" || rm === "rent" && pm === "rent", 10, rm + " / " + pm);
  const facing = String(req.facing || "").trim().toLowerCase(), pf = String(prop.facing || "").trim().toLowerCase();
  add("Facing", !facing || facing === "any" || facing === pf, 10, pf || "Not specified");
  const road = String(req.roadWidth || "").trim().toLowerCase(), pr = String(prop.roadWidth || "").trim().toLowerCase();
  add("Road width", !road || road === pr, 5, pr || "Not specified");
  const radius = Number(req.preferredRadiusKm || 2);
  add("Distance", km == null ? nearby : km <= radius, 20, km == null ? "Approximate locality" : km.toFixed(2) + " km · Initial radius " + radius + " km");
  return {score: Math.round(checks.reduce((n, x) => n + (x.matched ? x.weight : 0), 0)), checks};
}

const normalize = s => String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
function typeName(s) {
  const n = normalize(s);
  if (/flat|apartment|residential/.test(n)) return "flat";
  if (/villa/.test(n)) return "villa";
  if (/house|bungalow/.test(n)) return "house";
  if (/plot|land|farm/.test(n)) return "plot";
  if (/commercial|office|shop|retail/.test(n)) return "commercial";
  return n === "other" ? "other" : "";
}
function squareFeet(value, unit) {
  const u = normalize(unit);
  const factor = {"sq ft":1,"sqft":1,"square feet":1,"sq yd":9,"sqyd":9,"gaj":9,"acre":43560,"acres":43560}[u];
  return Number.isFinite(value) && value > 0 && factor ? value * factor : null;
}
function listingArea(area) {
  const m = String(area || "").replace(/,/g, "").match(/^\s*(\d+(?:\.\d+)?)\s*(sq\.?\s*ft|sq\.?\s*yd|square feet|gaj|acres?)\s*$/i);
  return m ? squareFeet(Number(m[1]), m[2].replace(".", "").replace(/\s+/g, " ")) : null;
}
function nearLocality(label, locality, city) {
  const parts = String(label || "").split(",").map(normalize).filter(Boolean);
  const loc = normalize(locality), town = normalize(city);
  if (!parts.length) return false;
  if (loc && parts.some(p => p === loc || p.length >= 4 && (" " + loc + " ").includes(" " + p + " "))) return true;
  return parts.length === 1 && !!town && parts[0] === town;
}
export function buyerListingEligible(demand, listing) {
  if (!demand || !listing || !["Buy", "Rent"].includes(demand.purpose)) return null;
  const rt = typeName(demand.propertyType), pt = typeName(listing.kind);
  if (!rt || !pt || (rt !== "other" && rt !== pt)) return null;
  if (demand.purpose !== listing.purpose || !(listing.price > 0 && listing.price <= demand.budget)) return null;
  return true;
}
function distanceKm(lat1,lng1,lat2,lng2) {
  const rad = n => n * Math.PI / 180;
  const a = Math.sin(rad(lat2-lat1)/2)**2 + Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(rad(lng2-lng1)/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0,1-a)));
}
export function matchBuyerListing(demand, listing, point = null) {
  if (!buyerListingEligible(demand, listing)) return null;
  const rt = typeName(demand.propertyType), pt = typeName(listing.kind);
  const hasCell = Number.isInteger(demand.latCell) && Number.isInteger(demand.lngCell);
  const km = point && hasCell ? distanceKm(demand.latCell/100,demand.lngCell/100,point.lat,point.lng) : null;
  const nearby = km == null ? nearLocality(demand.locationLabel, listing.locality, listing.city) : km <= 5;
  if (!nearby) return null;
  const targetArea = squareFeet(Number(demand.size), demand.sizeUnit), area = listingArea(listing.area);
  const result = scorePair({
    propertyType: rt, budgetMin: 0, budgetMax: demand.budget,
    areaMin: targetArea ? targetArea * .75 : 1, areaMax: targetArea ? targetArea * 1.25 : 0, areaUnit: "sq ft",
    transactionType: demand.purpose.toLowerCase(), facing: "", roadWidth: "", preferredRadiusKm: 5
  }, {
    propertyType: pt, askingPrice: listing.price, area: area || 0, areaUnit: "sq ft",
    transactionType: listing.purpose === "Rent" ? "rent" : "sale"
  }, km, nearby);
  return {score: result.score, distanceKm: km, areaMatched: !!targetArea && !!area && area >= targetArea * .75 && area <= targetArea * 1.25};
}
