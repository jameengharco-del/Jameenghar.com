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

import { publishYouTube, publishLinkedIn, publishMetaFacebook, publishMetaInstagram } from "./platform-adapters.js";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};
const OWNER_APP_ORIGIN = "https://jameenghar.com";

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: JSON_HEADERS
  });
}

function ownerVerificationCors(response, origin) {
  const headers = new Headers(response.headers);
  headers.set("vary", "Origin");
  if (origin === OWNER_APP_ORIGIN) {
    headers.set("access-control-allow-origin", OWNER_APP_ORIGIN);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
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
function isImageKitUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" &&
      parsed.hostname === "ik.imagekit.io" &&
      !parsed.username && !parsed.password;
  } catch {
    return false;
  }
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


const OWNER_ADMIN_UID = "P46WrdzpVWVHVC4t6vqIOYcZfxC3";

function firestoreValue(fields, key) {
  const value = fields?.[key];
  if (value === undefined || value === null) return undefined;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) {
    return (value.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ("mapValue" in value) {
    return decodeFirestoreMap(value.mapValue.fields || {});
  }
  return undefined;
}

function decodeFirestoreValue(value) {
  if (value === undefined || value === null) return undefined;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if ("mapValue" in value) return decodeFirestoreMap(value.mapValue.fields || {});
  return undefined;
}

function decodeFirestoreMap(fields) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decodeFirestoreValue(value)]));
}

async function verifyFirebaseOwnerToken(idToken, env) {
  if (!env.FIREBASE_API_KEY || !env.FIREBASE_PROJECT_ID) {
    throw new Error("Firebase Worker configuration is missing.");
  }
  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" +
      encodeURIComponent(env.FIREBASE_API_KEY),
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!response.ok) throw new Error("Firebase sign-in token is invalid or expired.");
  const data = await response.json();
  const user = data.users?.[0];
  if (!user?.localId || user.localId !== OWNER_ADMIN_UID || user.disabled === true) {
    throw new Error("Only the fixed JameenGhar Owner/Admin account can verify publishing jobs.");
  }
  return user.localId;
}

async function readFirestoreDocument(projectId, path, idToken, label) {
  const url = "https://firestore.googleapis.com/v1/projects/" +
    encodeURIComponent(projectId) + "/databases/(default)/documents/" +
    path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(url, {
    headers: { authorization: "Bearer " + idToken }
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    // Keep provider details out of responses; identify only the verification step
    // so an Owner can diagnose deployed Firestore rules without leaking document data.
    throw new Error("Firestore verification failed while checking " + label + " (" + response.status + ").");
  }
  return response.json();
}

async function verifyMetaInstagramReadiness(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) return json({ error: "Firebase Owner sign-in is required." }, 401);
  try { await verifyFirebaseOwnerToken(idToken, env); }
  catch (error) { return json({ error: error.message }, 401); }
  const userToken = env.META_ACCESS_TOKEN;
  const pageToken = env.META_PAGE_ACCESS_TOKEN;
  const instagramUserId = env.META_INSTAGRAM_USER_ID;
  const facebookPageId = env.META_PAGE_ID;
  if (!userToken || !pageToken || !instagramUserId || !facebookPageId) {
    return json({
      ok: false,
      status: "not_configured",
      missing: [
        ...(!userToken ? ["META_ACCESS_TOKEN secret (User Token)"] : []),
        ...(!pageToken ? ["META_PAGE_ACCESS_TOKEN secret (Page Access Token)"] : []),
        ...(!facebookPageId ? ["META_PAGE_ID variable"] : []),
        ...(!instagramUserId ? ["META_INSTAGRAM_USER_ID variable"] : [])
      ],
      publishingEnabled: false
    }, 409);
  }
  if (String(instagramUserId) !== "17841430214352696" ||
      String(facebookPageId) !== "1467068986494076") {
    return json({ ok: false, status: "blocked", reason: "Configured Facebook Page or Instagram account ID does not match the confirmed JameenGhar assets.", publishingEnabled: false }, 409);
  }

  const version = env.META_GRAPH_API_VERSION || "v27.0";
  const base = "https://graph.facebook.com/" + encodeURIComponent(version);
  class MetaCheckError extends Error {
    constructor(check, httpStatus, data) {
      super("Meta credential verification failed.");
      this.details = { check, httpStatus,
        ...(Number.isSafeInteger(data?.error?.code) ? { providerCode: data.error.code } : {}),
        ...(Number.isSafeInteger(data?.error?.error_subcode) ? { providerSubcode: data.error.error_subcode } : {}) };
    }
  }
  async function metaGet(path, accessToken = userToken, check = "user_permissions") {
    const url = new URL(base + "/" + path);
    url.searchParams.set("access_token", accessToken);
    const response = await fetch(url.toString(), { method: "GET" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      // Never return provider request URLs or credential-bearing details.
      throw new MetaCheckError(check, response.status, data);
    }
    return data;
  }

  try {
    const [account, page, permissionResult, pageIdentity] = await Promise.all([
      metaGet(encodeURIComponent(instagramUserId) + "?fields=id,username", userToken, "instagram_account"),
      metaGet(encodeURIComponent(facebookPageId) + "?fields=id,name,instagram_business_account", userToken, "facebook_page"),
      metaGet("me/permissions"),
      metaGet("me?fields=id,name", pageToken, "page_token")
    ]);
    const granted = new Set((permissionResult.data || [])
      .filter(item => item.status === "granted")
      .map(item => item.permission));
    const required = ["pages_show_list", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "pages_read_engagement"];
    const missingPermissions = required.filter(permission => !granted.has(permission));
    if (account.id !== instagramUserId || account.username !== "jameenghar.co" ||
        page.id !== facebookPageId || page.name !== "Jameenghar.com" ||
        page.instagram_business_account?.id !== instagramUserId ||
        pageIdentity.id !== facebookPageId || pageIdentity.name !== "Jameenghar.com") {
      return json({ ok: false, status: "blocked", reason: "Meta token did not resolve to the confirmed JameenGhar Facebook Page and its linked Instagram account.", publishingEnabled: false }, 409);
    }
    if (missingPermissions.length) {
      return json({
        ok: false,
        status: "missing_permissions",
        assets: {
          facebookPage: { id: page.id, name: page.name },
          instagram: { id: account.id, username: account.username }
        },
        missingPermissions,
        publishingEnabled: false
      }, 409);
    }
    return json({
      ok: true,
      status: "meta_assets_verified",
      assets: {
        facebookPage: { id: page.id, name: page.name },
        instagram: { id: account.id, username: account.username }
      },
      permissionsVerified: required,
      publishingEnabled: false,
      nextStep: "Complete private media-container tests and review the Owner-authorized publishing adapters."
    });
  } catch (error) {
    return json({
      ok: false,
      status: "verification_failed",
      reason: "Meta could not verify this credential/account combination. Confirm the token type, expiration, app access, and Instagram asset assignment.",
      ...(error instanceof MetaCheckError ? { diagnostic: error.details } : {}),
      publishingEnabled: false
    }, 401);
  }
}

async function verifyYouTubeReadiness(env) {
  const required = ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN", "YOUTUBE_CHANNEL_ID"];
  const missing = required.filter(key => !env[key]);
  if (missing.length) return { ok: false, status: "not_configured", missing, publishingEnabled: false };
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.YOUTUBE_CLIENT_ID,
        client_secret: env.YOUTUBE_CLIENT_SECRET,
        refresh_token: env.YOUTUBE_REFRESH_TOKEN,
        grant_type: "refresh_token"
      })
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.access_token) return {ok:false,status:"verification_failed",publishingEnabled:false,reason:tokenData.error==="invalid_grant"?"Reconnect Google and renew the YouTube refresh token.":tokenData.error==="invalid_client"?"Check the Google app client ID and secret.":"YouTube token refresh failed."};
    const response = await fetch("https://youtube.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true", {
      headers: { authorization: "Bearer " + tokenData.access_token }
    });
    const data = await response.json().catch(() => ({}));
    const channel = (data.items || []).find(item => String(item.id) === String(env.YOUTUBE_CHANNEL_ID));
    if (!response.ok || !channel) return { ok: false, status: "account_mismatch", reason:response.ok?"Choose the configured YouTube channel.":"Check YouTube Data API access and channel permissions.", publishingEnabled: false };
    return {
      ok: true,
      status: "youtube_channel_verified",
      account: { channelId: channel.id, title: channel.snippet?.title || null },
      publishingEnabled: false
    };
  } catch {
    return { ok: false, status: "verification_failed", reason: "YouTube OAuth or channel verification failed.", publishingEnabled: false };
  }
}

async function verifyLinkedInReadiness(env) {
  const required = ["LINKEDIN_ACCESS_TOKEN", "LINKEDIN_ORGANIZATION_ID", "LINKEDIN_VERSION"];
  const missing = required.filter(key => !env[key]);
  if (missing.length) return { ok: false, status: "not_configured", missing, publishingEnabled: false };
  if (!/^\d{6}$/.test(String(env.LINKEDIN_VERSION))) {
    return { ok: false, status: "blocked", reason: "LINKEDIN_VERSION must use YYYYMM format.", publishingEnabled: false };
  }
  if (!/^\d{1,30}$/.test(String(env.LINKEDIN_ORGANIZATION_ID))) {
    return { ok: false, status: "blocked", reason: "LINKEDIN_ORGANIZATION_ID must be a numeric organization ID.", publishingEnabled: false };
  }
  try {
    const response = await fetch("https://api.linkedin.com/rest/organizations/" +
      encodeURIComponent(env.LINKEDIN_ORGANIZATION_ID) + "?projection=(id,localizedName)", {
      headers: {
        authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN,
        "linkedin-version": String(env.LINKEDIN_VERSION),
        "x-restli-protocol-version": "2.0.0"
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || String(data.id) !== String(env.LINKEDIN_ORGANIZATION_ID)) {
      return { ok: false, status: "verification_failed", reason: "LinkedIn could not verify the configured Company Page and access.", publishingEnabled: false };
    }
    const localizedName = data.localizedName && typeof data.localizedName === "object"
      ? Object.values(data.localizedName)[0]
      : data.localizedName;
    return {
      ok: true,
      status: "linkedin_organization_verified",
      account: { organizationId: String(data.id), name: localizedName || null },
      publishingEnabled: false
    };
  } catch {
    return { ok: false, status: "verification_failed", reason: "LinkedIn organization verification failed.", publishingEnabled: false };
  }
}

async function verifyConnectorReadiness(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) return json({ error: "Firebase Owner sign-in is required." }, 401);
  try { await verifyFirebaseOwnerToken(idToken, env); }
  catch (error) { return json({ error: error.message }, 401); }
  const [youtube, linkedin] = await Promise.all([
    verifyYouTubeReadiness(env), verifyLinkedInReadiness(env)
  ]);
  return json({
    ok: youtube.ok && linkedin.ok,
    connectors: { youtube, linkedin },
    publishingEnabled: false
  }, youtube.ok && linkedin.ok ? 200 : 409);
}

async function verifyApprovedJob(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) return json({ error: "Firebase Owner sign-in is required." }, 401);

  let ownerUid;
  try { ownerUid = await verifyFirebaseOwnerToken(idToken, env); }
  catch (error) { return json({ error: error.message }, 401); }

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Request body must be valid JSON." }, 400); }

  const marketplaceId = String(body.marketplacePropertyId || "").trim();
  if (!/^[A-Za-z0-9_-]{1,140}$/.test(marketplaceId)) {
    return json({ error: "A valid marketplacePropertyId is required." }, 400);
  }

  try {
    const projectId = env.FIREBASE_PROJECT_ID;
    const marketplace = await readFirestoreDocument(
      projectId, "marketplaceProperties/" + marketplaceId, idToken, "marketplace approval record"
    );
    const social = await readFirestoreDocument(
      projectId, "socialPublishing/" + marketplaceId, idToken, "social queue record"
    );
    if (!marketplace || !social) {
      return json({ ok: false, status: "blocked", reason: "Approved property or social job was not found." }, 404);
    }

    const p = marketplace.fields || {};
    const j = social.fields || {};
    if (firestoreValue(p, "demoTestOnly") === true ||
        /^\s*DEMO ONLY\b/i.test(String(firestoreValue(p, "title") || ""))) {
      return json({ ok: false, status: "blocked", reason: "Demo properties cannot be shared." }, 409);
    }
    if (firestoreValue(p, "status") !== "active" ||
        firestoreValue(p, "proofStatus") !== "approved" ||
        firestoreValue(p, "reviewedBy") !== ownerUid) {
      return json({ ok: false, status: "blocked", reason: "Owner approval or proof verification is missing." }, 409);
    }

    const proofId = firestoreValue(p, "proofDocumentId");
    if (!proofId || !/^[A-Za-z0-9_-]{1,180}$/.test(proofId)) {
      return json({ ok: false, status: "blocked", reason: "Private proof record reference is invalid." }, 409);
    }
    const privateProof = await readFirestoreDocument(
      projectId, "marketplacePrivate/" + proofId, idToken, "Owner-only proof record"
    );
    if (!privateProof ||
        firestoreValue(privateProof.fields, "proofStatus") !== "approved" ||
        firestoreValue(privateProof.fields, "recordId") !== marketplaceId ||
        firestoreValue(privateProof.fields, "recordType") !== "seller_property" ||
        firestoreValue(privateProof.fields, "reviewedBy") !== ownerUid ||
        typeof firestoreValue(privateProof.fields, "proofFileId") !== "string" ||
        !firestoreValue(privateProof.fields, "proofFileId").trim()) {
      return json({ ok: false, status: "blocked", reason: "Owner-only proof document has not been approved." }, 409);
    }

    const publicId = "smart_" + marketplaceId;
    const publicListing = await readFirestoreDocument(
      projectId, "properties/" + publicId, idToken, "published public listing"
    );
    if (!publicListing ||
        firestoreValue(publicListing.fields, "isPublished") !== true ||
        firestoreValue(publicListing.fields, "sourceMarketplacePropertyId") !== marketplaceId ||
        firestoreValue(publicListing.fields, "approvedBy") !== ownerUid) {
      return json({ ok: false, status: "blocked", reason: "Public JameenGhar listing is not confirmed as published." }, 409);
    }

    if (firestoreValue(j, "websiteStatus") !== "published" ||
        firestoreValue(j, "propertyId") !== publicId ||
        firestoreValue(j, "marketplacePropertyId") !== marketplaceId ||
        firestoreValue(publicListing.fields, "videoUrl") !== firestoreValue(p, "videoUrl") ||
        firestoreValue(publicListing.fields, "videoDurationSeconds") !== firestoreValue(p, "videoDurationSeconds")) {
      return json({ ok: false, status: "blocked", reason: "Social job is not linked to the published listing." }, 409);
    }

    const sourceVideoUrl = firestoreValue(p, "videoUrl");
    const videoDurationSeconds = firestoreValue(p, "videoDurationSeconds");
    if (firestoreValue(j, "sourceVideoUrl") !== sourceVideoUrl ||
        Number(firestoreValue(j, "sourceVideoDurationSeconds")) !== Number(videoDurationSeconds)) {
      return json({ ok: false, status: "blocked", reason: "Social job source video does not match the Owner-approved original." }, 409);
    }
    if (typeof sourceVideoUrl !== "string" ||
        !isImageKitUrl(sourceVideoUrl) ||
        !(videoDurationSeconds > 0 && videoDurationSeconds <= 60)) {
      return json({ ok: false, status: "blocked", reason: "Approved original property video is missing or invalid." }, 409);
    }

    const safe = {};
    const safeKeys = ["title", "purpose", "transactionType", "propertyType", "city", "locality", "approxArea", "price", "area", "facing", "roadWidth", "photoUrls"];
    for (const key of safeKeys) {
      const value = firestoreValue(publicListing.fields, key);
      if (value === undefined || value === null) continue;
      if (key === "photoUrls") {
        if (!Array.isArray(value) || value.length > 10 || value.some(item => !isImageKitUrl(item))) {
          return json({ ok: false, status: "blocked", reason: "Published listing contains an invalid public photo reference." }, 409);
        }
      } else if (typeof value === "string") {
        if (value.length > 240 || /[\r\n\u0000-\u001f]/.test(value)) {
          return json({ ok: false, status: "blocked", reason: "Published listing contains invalid public text." }, 409);
        }
      } else if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        return json({ ok: false, status: "blocked", reason: "Published listing contains an unsupported public field value." }, 409);
      }
      safe[key] = value;
    }
    return json({
      ok: true,
      status: "approved_job_verified",
      marketplacePropertyId: marketplaceId,
      propertyId: publicId,
      sourceVideoUrl,
      videoDurationSeconds,
      publicData: safe,
      productionStatus: firestoreValue(j, "productionStatus") || "awaiting_renderer",
      channels: firestoreValue(j, "channels") || {},
      publishingEnabled: false
    });
  } catch (error) {
    return json({ ok: false, status: "verification_error", error: error.message }, 502);
  }
}

const PUBLISHERS = {
  facebook: publishMetaFacebook, instagram: publishMetaInstagram,
  youtube: publishYouTube, linkedin: publishLinkedIn
};

async function updateChannel(env, id, token, updateTime, platform, channel) {
  const database = "projects/" + env.FIREBASE_PROJECT_ID + "/databases/(default)";
  const url = "https://firestore.googleapis.com/v1/" + database + "/documents:commit";
  const fields = Object.fromEntries(Object.entries(channel).map(([key, value]) =>
    [key, typeof value === "number" ? { integerValue: String(value) } : { stringValue: String(value) }]));
  const response = await fetch(url, {
    method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ writes: [{ update: { name: database + "/documents/socialPublishing/" + id, fields: {
      channels: { mapValue: { fields: { [platform]: { mapValue: { fields } } } } },
      updatedAt: { timestampValue: new Date().toISOString() }
    } }, updateMask: { fieldPaths: ["channels." + platform, "updatedAt"] }, currentDocument: { updateTime } }] })
  });
  if (!response.ok) throw new Error("Queue update failed (" + response.status + ").");
  const result = await response.json();
  if (!result.writeResults?.[0]?.updateTime) throw new Error("Queue update time was not returned.");
  return result.writeResults[0];
}

const AUTO_CHANNELS = ["facebook", "instagram", "youtube"];
const AUTO_FACTS = ["propertyType", "transactionType", "city", "locality", "area", "price", "facing", "roadWidth"];

export function autoConsentMatches(job, approved) {
  const consent = job?.autoPublishConsent;
  const channels = job?.selectedChannels;
  if (!consent || consent.version !== 1 || consent.reviewedBy !== OWNER_ADMIN_UID ||
      consent.reviewedPublicContent !== true || consent.sourceVideoUrl !== approved?.sourceVideoUrl ||
      !Array.isArray(channels) || !channels.length || new Set(channels).size !== channels.length ||
      channels.some(channel => !AUTO_CHANNELS.includes(channel)) ||
      !Array.isArray(consent.channels) || JSON.stringify([...channels].sort()) !== JSON.stringify([...consent.channels].sort()) ||
      (channels.includes("youtube") && consent.publicYouTube !== true) || !consent.publicFacts) return false;
  const privateText = /@|(?:\+?\d[\d ()-]{8,}\d)|\b\d{1,3}\.\d{4,}\b|[\r\n\u0000-\u001f]/;
  return typeof approved?.sourceVideoUrl === "string" && AUTO_FACTS.every(key => {
    const value = approved.publicData?.[key] ?? null;
    return (consent.publicFacts[key] ?? null) === value &&
      (typeof value !== "string" || (value.length <= 80 && !privateText.test(value)));
  });
}


// Only use the delivery receipt stored in the owner-only queue for mutations.
export async function prepareRemoval(env,platform,id,send=fetch){
  if(!AUTO_CHANNELS.includes(platform)||typeof id!=="string")throw Error("Invalid receipt");
  let url,token,account,field;
  if(platform==="youtube"){
    if(!/^[\w-]{11}$/.test(id))throw Error("Invalid video ID");
    const auth=await send("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
      client_id:env.YOUTUBE_CLIENT_ID,client_secret:env.YOUTUBE_CLIENT_SECRET,
      refresh_token:env.YOUTUBE_REFRESH_TOKEN,grant_type:"refresh_token"})});
    token=(await auth.json()).access_token;
    if(!auth.ok||!token)throw Error("Reconnect YouTube");
    url="https://www.googleapis.com/youtube/v3/videos?id="+id;
    account=env.YOUTUBE_CHANNEL_ID;
  }else{
    if(!/^\d{5,30}$/.test(id))throw Error("Invalid media ID");
    url="https://graph.facebook.com/"+(env.META_GRAPH_API_VERSION||"v27.0")+"/"+id;
    const ig=platform==="instagram";
    token=ig?env.META_ACCESS_TOKEN:env.META_PAGE_ACCESS_TOKEN;
    account=ig?env.META_INSTAGRAM_USER_ID:env.META_PAGE_ID;
    field=ig?"owner":"from";
  }
  if(!account||!token)throw Error("Missing account");
  const headers={authorization:"Bearer "+token};
  if(platform==="instagram"){
    const grant=await send("https://graph.facebook.com/"+(env.META_GRAPH_API_VERSION||"v27.0")+"/me/permissions",{headers});
    if(!grant.ok||!(await grant.json()).data?.some(x=>x.permission==="instagram_manage_contents"&&x.status==="granted"))throw Error("instagram_manage_contents");
  }
  if(platform==="facebook"){
    const scoped=account+"_"+id;
    const endpoint=url.slice(0,url.lastIndexOf("/")+1)+scoped;
    const post=await send(endpoint+"?fields=id,from",{headers});
    const details=await post.json();
    if(post.ok&&details?.id===scoped&&details.from?.id===account){url=endpoint;id=scoped}
  }
  const check=await send(url+(field?"?fields=id,"+field:"&part=snippet"),{headers});
  const data=await check.json();
  const media=field?data:data.items?.[0];
  if(!check.ok||media?.id!==id||(field?media[field]?.id:media.snippet?.channelId)!==account)throw Error("Account mismatch");
  return async()=>{
    const response=await send(url,{method:"DELETE",headers});
    if(!response.ok)throw Error("Deletion not confirmed");
    if(!field&&response.status===204)return;
    const answer=await response.json();
    if(answer!==true&&answer?.success!==true&&answer?.deleted_id!==id)throw Error("No confirmation");
  };
}

const BUYER_FILM="https://jameenghar.com/vatika/buyer45.mp4";
const FILM_ID="vJZ3zmYeZTU1uXV3kufY";
export function filmEligible(id,job,listing,market,uid){
 return id===FILM_ID && job.websiteStatus==="published" && job.propertyId==="smart_"+id &&
 job.marketplacePropertyId===id && !job.sourceVideoUrl && !job.autoPublishConsent &&
 market.status==="active" && ["approved","not_provided"].includes(market.proofStatus) && market.reviewedBy===uid &&
 !market.demoTestOnly && !listing.demoTestOnly && listing.approvedBy===uid &&
 listing.isPublished===true && listing.sourceMarketplacePropertyId===id &&
 Number(listing.price)===3500000 && Number(listing.plotLength)===25 && Number(listing.plotWidth)===10 && listing.dimensionUnit==="ft" && listing.cornerPlot===true && parseFloat(listing.roadWidth)===120 && listing.area==="250 Sq Ft";
}
async function publishFilm(request,env,body){
 const {marketplacePropertyId:id,platform,postId,action}=body;
 if(!AUTO_CHANNELS.includes(platform)||id!==FILM_ID||body.film!==BUYER_FILM||
 !["publish","repost"].includes(action)||env.PUBLISHING_ENABLED!=="true")return json({status:"invalid_film"},400);
 const token=(request.headers.get("authorization")||"").slice(7);
 if(!token)return json({status:"owner_required"},401);
 let claim,stage="owner";
 try{
  const uid=await verifyFirebaseOwnerToken(token,env);
  stage="listing";
  const read=path=>readFirestoreDocument(env.FIREBASE_PROJECT_ID,path,token,"listing");
  const [doc,p,m]=await Promise.all([read("socialPublishing/"+id),read("properties/smart_"+id),read("marketplaceProperties/"+id)]);
  const job=decodeFirestoreMap(doc.fields),receipt=job.channels?.[platform];
  if(!doc.updateTime||!filmEligible(id,job,decodeFirestoreMap(p.fields),decodeFirestoreMap(m.fields),uid))return json({status:"listing_changed"},409);
  const recover=platform==="instagram"&&action==="publish"&&receipt?.status==="delivery_unknown"&&receipt?.film===BUYER_FILM&&!receipt.postId;
  if(!recover&&(action==="publish"?receipt?.postId||!(receipt?.status==="not_selected"||(platform!=="youtube"&&receipt?.status==="published_manually"&&job.metaCrosspostId==="122120396193559616")):!postId||receipt?.postId!==postId||receipt?.status!=="deleted"||receipt?.film!==BUYER_FILM))return json({status:"receipt_changed"},409);
  stage="media";
  const file=await fetch(BUYER_FILM,{redirect:"manual"});
  stage="file_"+file.status;
  if(!file.ok||!file.headers.get("content-type")?.startsWith("video/"))throw Error();
  stage="digest";
  const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
  stage="content";
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")!=="dbd8dac947155e254583eb7345f3bb9bf9c763462e38673cca9e46e47ff3b1ac")throw Error();
  stage="connection";
  const ready=platform==="youtube"?await verifyYouTubeReadiness(env):await(await verifyMetaInstagramReadiness(request.clone(),env)).json();
  if(!ready.ok)throw Error();
  const title="Vatika Road, Jaipur | 250 sq ft commercial corner plot | ₹35 lakh";
  const description=title+"\n25 × 10 ft · 120 ft road · ₹14,000 per sq ft\nhttps://jameenghar.com/vatika/\nJameenGhar.com पर Buyer Dashboard बनाएं और Enquire Now से अपनी रुचि बताएं।";
  let existing;
  if(recover){
    stage="instagram_history";
    const url="https://graph.facebook.com/"+(env.META_GRAPH_API_VERSION||"v27.0")+"/"+env.META_INSTAGRAM_USER_ID+"/media?fields=id,caption,permalink,timestamp&limit=25";
    const response=await fetch(url,{headers:{authorization:"Bearer "+env.META_PAGE_ACCESS_TOKEN}});
    const history=await response.json();
    if(!response.ok||!Array.isArray(history.data)||!history.data.length)throw Error();
    const matches=history.data.filter(row=>row.caption?.includes(title)&&row.caption?.includes("jameenghar.com/vatika/"));
    if(matches.length>1)throw Error();
    existing=matches[0];
    if(!existing&&Date.now()-Date.parse(doc.updateTime)<120000)return json({status:"wait_for_processing"},409);
  }
  if(body.dryRun===true)return json({ok:true,status:existing?"already_present":"verified"});
  if(body.confirmed!==true)return json({status:"confirmation_required"},409);
  stage="claim";
  const attempt={previousManualCrosspost:platform!=="youtube"?job.metaCrosspostId||"":"",film:BUYER_FILM,approvedBy:uid,attemptId:crypto.randomUUID(),attemptCount:Number(receipt.attemptCount||0)+1};
  claim=await updateChannel(env,id,token,doc.updateTime,platform,{...attempt,status:"publishing"});
  const result=existing?{id:existing.id,url:existing.permalink}:await PUBLISHERS[platform](env,{videoUrl:BUYER_FILM,title,description,privacyStatus:"public"});
  await updateChannel(env,id,token,claim.updateTime,platform,{...attempt,status:"published",postId:String(result.id),url:result.url||""});
  return json({ok:true,status:"published",result});
 }catch(err){
  if(claim&&platform==="instagram"&&/^Instagram Reel (creation|processing|publishing)/.test(err.message))stage=err.message.split(" ").slice(0,3).join("_");
  if(claim)try{await updateChannel(env,id,token,claim.updateTime,platform,{status:"delivery_unknown",film:BUYER_FILM})}catch{}
  return json({status:claim?"delivery_unknown_"+stage:stage+"_check_failed"},409);
 }
}
async function managePost(request,env){
  let body;
  try{body=await request.clone().json()}catch{return json({error:"Invalid request"},400)}
  const {platform,marketplacePropertyId:id,postId,action}=body||{};
  if(body?.film && action!=="delete")return publishFilm(request,env,body);
  if(!AUTO_CHANNELS.includes(platform)||!["delete","repost"].includes(action)||!postId||!/^[\w-]{1,140}$/.test(id||""))return json({error:"Invalid receipt"},400);
  if(action==="repost")return publishApproved(request,env,true);
  const token=(request.headers.get("authorization")||"").slice(7);
  if(!token)return json({error:"Sign in"},401);
  let claim;
  try{
    await verifyFirebaseOwnerToken(token,env);
    const doc=await readFirestoreDocument(env.FIREBASE_PROJECT_ID,"socialPublishing/"+id,token,"receipt");
    const receipt=decodeFirestoreMap(doc.fields).channels?.[platform];
    if(!doc.updateTime||receipt?.status!=="published"||receipt.postId!==postId)return json({status:"receipt_changed"},409);
    const remove=await prepareRemoval(env,platform,receipt.postId);
    if(body.dryRun===true)return json({ok:true,status:"verified"});
    claim=await updateChannel(env,id,token,doc.updateTime,platform,{postId,status:"deleting"});
    await remove();
    await updateChannel(env,id,token,claim.updateTime,platform,{postId,film:receipt.film||"",status:"deleted",deletedAt:new Date().toISOString()});
    return json({ok:true,status:"deleted"});
  }catch(err){
    if(err.message==="instagram_manage_contents")return json({status:"instagram_manage_contents permission required"},409);
    if(claim)try{await updateChannel(env,id,token,claim.updateTime,platform,{postId,status:"deletion_unknown"})}catch{}
    return json({status:claim?"deletion_unknown":"check_account_or_receipt"},409);
  }
}

async function publishApproved(request, env, repost=false) {
  if (String(env.PUBLISHING_ENABLED).toLowerCase() !== "true") {
    return json({ ok: false, status: "publishing_disabled" }, 423);
  }
  let body;
  try { body = await request.clone().json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  const platform = body?.platform;
  if (!Object.hasOwn(PUBLISHERS, platform)) return json({ error: "Invalid platform." }, 400);
  if (platform === "linkedin") return json({ ok: false, status: "blocked", reason: "LinkedIn is disabled." }, 409);
  const automatic = body.automatic === true;
  if (!automatic && String(env.AUTO_PUBLISH_ENABLED).toLowerCase() === "true") {
    return json({ ok: false, status: "blocked", reason: "Owner-approved automatic workflow required." }, 409);
  }
  if (automatic && String(env.AUTO_PUBLISH_ENABLED).toLowerCase() !== "true") {
    return json({ ok: false, status: "auto_publishing_disabled" }, 423);
  }
  const verification = await verifyApprovedJob(request.clone(), env);
  if (!verification.ok) return verification;
  const approved = await verification.json();
  const id = approved.marketplacePropertyId;
  const token = (request.headers.get("authorization") || "").slice(7);
  let claim;
  try {
    const social = await readFirestoreDocument(env.FIREBASE_PROJECT_ID, "socialPublishing/" + id, token, "social queue record");
    const j = decodeFirestoreMap(social?.fields || {});
    const channel = j.channels?.[platform];
    const privacyReady = automatic
      ? j.privacyReviewStatus === "source_approved" && autoConsentMatches(j, approved)
      : j.privacyReviewStatus === "approved";
    if (!social?.updateTime || !j.selectedChannels?.includes(platform) ||
        j.productionStatus !== "rendered" || j.audioStatus !== "ai_voiceover_generated" ||
        !privacyReady || j.renderedFromSourceVideoUrl !== approved.sourceVideoUrl ||
        !isImageKitUrl(j.renderedVideoUrl) || (repost ? channel?.status!=="deleted" || channel.postId!==body.postId : !["awaiting_render", "ready"].includes(channel?.status))) {
      return json({ ok: false, status: "blocked", reason: "Reviewed media and an available selected channel are required." }, 409);
    }
    let ready;
    if (platform === "youtube") ready = await verifyYouTubeReadiness(env);
    else if (platform === "linkedin") ready = await verifyLinkedInReadiness(env);
    else ready = await (await verifyMetaInstagramReadiness(request.clone(), env)).json();
    if (!ready.ok) return json({ ok: false, status: "connector_not_ready", connector: ready }, 409);
    if (body.dryRun === true) return json({ ok: true, status: "ready_to_publish" });
    const attempt = { ...(repost?{previousPostId:body.postId}:{}), status: "publishing", attemptId: crypto.randomUUID(), attemptCount: Number(channel.attemptCount || 0) + 1 };
    claim = await updateChannel(env, id, token, social.updateTime, platform, attempt);
    const facts = approved.publicData || {};
    const title = [facts.propertyType || "Property", facts.city].filter(Boolean).join(" in ").slice(0, 100);
    const propertyUrl = "https://jameenghar.com/?property=" + encodeURIComponent(approved.propertyId) + "#properties";
    const description = [title, ...["transactionType", "locality", "area", "price"].map(k =>
      facts[k] === undefined ? "" : String(facts[k])), propertyUrl].filter(Boolean).join(" · ").slice(0, 2200);
    const result = await PUBLISHERS[platform](env, { videoUrl: j.renderedVideoUrl, title, description,
      ...(automatic && platform === "youtube" ? { privacyStatus: "public" } : {}) });
    await updateChannel(env, id, token, claim.updateTime, platform, {
      ...attempt, status: "published", postId: String(result.id), ...(result.url ? { url: result.url } : {})
    });
    return json({ ok: true, status: "published", result });
  } catch {
    // A provider may have accepted the post before a response was received.
    // Never automatically retry an uncertain delivery.
    if (claim?.updateTime) {
      try { await updateChannel(env, id, token, claim.updateTime, platform, { status: "delivery_unknown" }); } catch {}
      return json({ ok: false, status: "delivery_unknown", reason: "Check the platform before retrying." }, 502);
    }
    return json({ ok: false, status: "blocked", reason: "Queue could not be claimed. Refresh and check approval." }, 409);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/publish-approved" || url.pathname === "/manage-post") {
      const origin = request.headers.get("origin") || "";
      if (request.method === "OPTIONS") {
        if (origin !== OWNER_APP_ORIGIN) return json({ error: "Origin not allowed." }, 403);
        return new Response(null, { status: 204, headers: {
          "access-control-allow-origin": OWNER_APP_ORIGIN,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "authorization, content-type", "vary": "Origin"
        } });
      }
      if (request.method === "POST") return ownerVerificationCors(url.pathname === "/manage-post" ? await managePost(request,env) : await publishApproved(request, env), origin);
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return ownerVerificationCors(json({
        ok: true,
        service: "jameenghar-social-publisher",
        approvedFilm: true, postManagement: 1, mode: String(env.PUBLISHING_ENABLED).toLowerCase() === "true" ? "publishing-enabled" : "preflight-only",
        publishingEnabled: String(env.PUBLISHING_ENABLED).toLowerCase() === "true",
        automaticPublishingEnabled: String(env.AUTO_PUBLISH_ENABLED).toLowerCase() === "true"
      }), request.headers.get("origin") || "");
    }

    if (url.pathname === "/meta/instagram/readiness") {
      const origin = request.headers.get("origin") || "";
      if (request.method === "OPTIONS") {
        if (origin !== OWNER_APP_ORIGIN) return json({ error: "Origin not allowed." }, 403);
        return new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": OWNER_APP_ORIGIN,
            "access-control-allow-methods": "POST, OPTIONS",
            "access-control-allow-headers": "authorization, content-type",
            "access-control-max-age": "600",
            "vary": "Origin"
          }
        });
      }
      if (request.method === "POST") {
        return ownerVerificationCors(await verifyMetaInstagramReadiness(request, env), origin);
      }
    }

    if (url.pathname === "/connectors/readiness") {
      const origin = request.headers.get("origin") || "";
      if (request.method === "OPTIONS") {
        if (origin !== OWNER_APP_ORIGIN) return json({ error: "Origin not allowed." }, 403);
        return new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": OWNER_APP_ORIGIN,
            "access-control-allow-methods": "POST, OPTIONS",
            "access-control-allow-headers": "authorization, content-type",
            "access-control-max-age": "600",
            "vary": "Origin"
          }
        });
      }
      if (request.method === "POST") {
        return ownerVerificationCors(await verifyConnectorReadiness(request, env), origin);
      }
    }

    if (url.pathname === "/verify-approved") {
      const origin = request.headers.get("origin") || "";
      if (request.method === "OPTIONS") {
        if (origin !== OWNER_APP_ORIGIN) {
          return json({ error: "Origin not allowed." }, 403);
        }
        return new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": OWNER_APP_ORIGIN,
            "access-control-allow-methods": "POST, OPTIONS",
            "access-control-allow-headers": "authorization, content-type",
            "access-control-max-age": "600",
            "vary": "Origin"
          }
        });
      }
      if (request.method === "POST") {
        return ownerVerificationCors(await verifyApprovedJob(request, env), origin);
      }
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

    // Exact top-level allowlist: unknown keys and nested objects are rejected.
    // This prevents alternate spellings, nested private fields, and exact-address leakage.
    const publicData = body.publicData;
    if (!publicData || typeof publicData !== "object" || Array.isArray(publicData)) {
      return json({ error: "publicData object is required." }, 400);
    }
    const allowedPublicKeys = new Set([
      "title", "purpose", "transactionType", "propertyType", "city",
      "locality", "approxArea", "price", "area", "facing", "roadWidth", "photoUrls"
    ]);
    const suppliedKeys = Object.keys(publicData);
    if (suppliedKeys.some(key => !allowedPublicKeys.has(key))) {
      return json({
        ok: false,
        status: "blocked",
        reason: "publicData contains an unapproved field."
      }, 422);
    }
    const textKeys = new Set(["title", "purpose", "transactionType", "propertyType", "city", "locality", "approxArea", "area", "facing", "roadWidth"]);
    for (const [key, value] of Object.entries(publicData)) {
      if (key === "photoUrls") {
        if (!Array.isArray(value) || value.length > 10 ||
            value.some(item => typeof item !== "string" || !isImageKitUrl(item))) {
          return json({ ok: false, status: "blocked", reason: "photoUrls must contain only approved ImageKit HTTPS URLs." }, 422);
        }
      } else if (key === "price") {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
          return json({ ok: false, status: "blocked", reason: "price must be a non-negative number." }, 422);
        }
      } else if (textKeys.has(key)) {
        if (typeof value !== "string" || value.length > 240 || /[\r\n\u0000-\u001f]/.test(value)) {
          return json({ ok: false, status: "blocked", reason: "publicData contains an invalid text value." }, 422);
        }
      }
    }

    let propertyUrl;
    try {
      propertyUrl = safeHttpsUrl(body.propertyUrl, "propertyUrl");
      const propertyHost = new URL(propertyUrl).hostname;
      if (propertyHost !== "jameenghar.com" && propertyHost !== "www.jameenghar.com") {
        throw new Error("propertyUrl must use the official JameenGhar domain.");
      }
    } catch (e) { return json({ error: e.message }, 400); }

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
    try {
      renderedVideoUrl = safeHttpsUrl(body.renderedVideoUrl, "renderedVideoUrl");
      if (!isImageKitUrl(renderedVideoUrl)) throw new Error("renderedVideoUrl must use the approved ImageKit host.");
    } catch (e) { return json({ error: e.message }, 400); }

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


