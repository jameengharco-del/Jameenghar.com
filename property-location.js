// Public coordinates are quantized to a roughly 1 km grid. Exact pins stay private.
export function publicAreaFromExact(point) {
 if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng)||
    Math.abs(point.lat)>85||Math.abs(point.lng)>180)return {};
 return {approxLat:Math.round(point.lat*100)/100,approxLng:Math.round(point.lng*100)/100};
}
