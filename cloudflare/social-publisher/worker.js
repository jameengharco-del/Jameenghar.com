/**
 * JameenGhar Social Publisher — safe foundation
 *
 * This worker intentionally does NOT publish yet. It provides an authenticated
 * preflight gate until the approved-property event, media renderer/voice-over,
 * and platform-specific credentials are wired and tested.
 *
 * Required secret (Cloudflare Worker > Settings > Variables and Secrets):
 *   SOCIAL_PUBLISHER_SECRET
 *
 * Never put platform tokens in source control or browser code.
 */

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: JSON_HEADERS
  });
}

function safeHttpsUrl(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(label + " is required.");
  }
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error(label + " must be a valid URL."); }
  if (parsed.protocol !== "https:") throw new Error(label + " must use HTTPS.");
  if (parsed.username || parsed.password) throw new Error(label + " must not contain embedded credentials.");
  return parsed.toString();
}

async function authorized(request, env) {
  const expected = env.SOCIAL_PUBLISHER_SECRET;
  if (!expected) return false;
  const header = request.headers.get("authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!supplied || supplied.length !== expected.length) return false;
  const a = new TextEncoder().encode(supplied);
  const b = new TextEncoder().encode(expected);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        service: "jameenghar-social-publisher",
        mode: "preflight-only",
        publishingEnabled: false
      });
    }

    if (url.pathname !== "/preflight" || request.method !== "POST") {
      return json({ error: "Not found." }, 404);
    }

    if (!(await authorized(request, env))) {
      return json({ error: "Unauthorized." }, 401);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Request body must be valid JSON." }, 400); }

    // This is a guardrail, not a substitute for authoritative Firestore checks.
    // The caller must be a trusted server-side approval workflow, never a browser.
    if (body.ownerApproved !== true || body.websitePublished !== true) {
      return json({
        ok: false,
        status: "blocked",
        reason: "Owner approval and website publication are both required."
      }, 409);
    }

    const propertyId = String(body.propertyId || "").trim();
    if (!propertyId || propertyId.length > 160) {
      return json({ error: "A valid propertyId is required." }, 400);
    }

    // Accept a strict public-safe allowlist only. Do not pass private source objects.
    const publicData = body.publicData;
    if (!publicData || typeof publicData !== "object" || Array.isArray(publicData)) {
      return json({ error: "publicData object is required." }, 400);
    }

    const forbiddenKeys = [
      "phone", "mobile", "email", "owner", "broker", "contact",
      "mapPin", "latitude", "longitude", "exactAddress", "fullAddress",
      "proof", "proofDocument", "documentUrl", "privateNotes"
    ];
    const suppliedKeys = Object.keys(publicData).map(k => k.toLowerCase());
    const blockedKey = suppliedKeys.find(k => forbiddenKeys.some(x => k.includes(x.toLowerCase())));
    if (blockedKey) {
      return json({
        ok: false,
        status: "blocked",
        reason: "Private/contact/location fields are not allowed in social payloads."
      }, 422);
    }

    let propertyUrl;
    try { propertyUrl = safeHttpsUrl(body.propertyUrl, "propertyUrl"); }
    catch (e) { return json({ error: e.message }, 400); }

    // Social publishing is deliberately held until the approved original video
    // has a verified 9:16 render with the required voice-over and privacy review.
    if (!body.renderedVideoUrl || body.audioVoiceoverVerified !== true || body.privacyPreflightPassed !== true) {
      return json({
        ok: true,
        status: "blocked_pending_media",
        propertyId,
        propertyUrl,
        required: [
          "renderedVideoUrl (HTTPS, derived from the original seller/broker video)",
          "audioVoiceoverVerified=true",
          "privacyPreflightPassed=true"
        ],
        publishingEnabled: false
      }, 202);
    }

    let renderedVideoUrl;
    try { renderedVideoUrl = safeHttpsUrl(body.renderedVideoUrl, "renderedVideoUrl"); }
    catch (e) { return json({ error: e.message }, 400); }

    return json({
      ok: true,
      status: "ready_for_platform_integration",
      propertyId,
      propertyUrl,
      renderedVideoUrl,
      publicData,
      publishingEnabled: false,
      message: "Preflight passed. Platform publishing remains disabled until server-side approval verification and platform adapters are completed."
    }, 202);
  }
};
