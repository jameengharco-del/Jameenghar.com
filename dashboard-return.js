const key = uid => "jgh-last-dashboard:" + uid;
export function rememberDashboard(uid, role, storage) {
  if (!uid || !["buyer", "seller"].includes(role)) return;
  try { (storage || globalThis.localStorage).setItem(key(uid), role); } catch {}
}
export function chooseDashboard(uid, access, storage) {
  let last = "";
  try { last = (storage || globalThis.localStorage).getItem(key(uid)) || ""; } catch {}
  if (last === "seller" && access.seller) return "seller";
  if (last === "buyer" && access.buyer) return "buyer";
  if (access.sellerProfile) return "seller";
  if (access.buyer) return "buyer";
  if (access.seller) return "seller";
  return null;
}
export function dashboardPath(role) {
  return role === "seller" ? "/seller-dashboard.html" : role === "buyer" ? "/?buyer=1" : null;
}
export function mayAutoOpen(url) {
  return ["/", "/index.html"].includes(url.pathname) && !url.hash &&
    [...url.searchParams.keys()].every(key => /^utm_/.test(key) || key === "gclid");
}
