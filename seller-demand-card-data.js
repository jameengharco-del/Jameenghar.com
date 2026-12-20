// Public-safe demand fields for verified Seller Dashboard users. No names or account IDs.
export function sellerDemandCard(d) {
  if (!d || d.status !== "open" || !["Buy", "Rent"].includes(d.purpose)) return null;
  const fields = ["purpose","propertyType","size","sizeUnit","budget","locationLabel","latCell","lngCell","verification","source","status","createdAt"];
  return Object.fromEntries([...fields, "plotLength","plotWidth","dimensionUnit"].filter(key => d[key] !== undefined).map(key => [key, d[key]]));
}

