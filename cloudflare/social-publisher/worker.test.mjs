import test from "node:test";
import assert from "node:assert/strict";

import worker, { autoConsentMatches } from "./worker.js";

const env = { SOCIAL_PUBLISHER_SECRET: "test-secret-for-local-tests" };
const call = (path, { method = "GET", token, body } = {}) => worker.fetch(
  new Request("https://social-publisher.test" + path, {
    method,
    headers: {
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(body ? { "content-type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  }),
  env
);

test("health endpoint confirms publishing is disabled", async () => {
  const response = await call("/health");
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.equal(data.publishingEnabled, false);
});

test("health is readable by the owner website without allowing other origins", async () => {
  const health = origin => worker.fetch(new Request("https://social-publisher.test/health", {
    headers: { origin }
  }), env);
  assert.equal((await health("https://jameenghar.com")).headers.get("access-control-allow-origin"), "https://jameenghar.com");
  assert.equal((await health("https://example.com")).headers.get("access-control-allow-origin"), null);
});

test("unknown routes are not found", async () => {
  const response = await call("/publish", { method: "POST" });
  assert.equal(response.status, 404);
});

test("preflight rejects missing authentication", async () => {
  const response = await call("/preflight", { method: "POST", body: {} });
  assert.equal(response.status, 401);
});

test("preflight rejects missing owner approval/publication", async () => {
  const response = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: { propertyId: "test-1", publicData: {}, propertyUrl: "https://jameenghar.com/property/test-1" }
  });
  assert.equal(response.status, 409);
});

test("preflight blocks private contact/location/proof fields", async () => {
  const response = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.com/property/test-1",
      publicData: { title: "Jaipur plot", ownerPhone: "9999999999" }
    }
  });
  assert.equal(response.status, 422);
});

test("preflight rejects unapproved address and location fields", async () => {
  for (const publicData of [
    { title: "Jaipur flat", address: "Exact private address" },
    { title: "Jaipur flat", location: { mapPin: "private" } },
    { title: "Jaipur flat", owner_contact: "private" }
  ]) {
    const response = await call("/preflight", {
      method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
      body: {
        ownerApproved: true, websitePublished: true, propertyId: "test-1",
        propertyUrl: "https://jameenghar.com/property/test-1", publicData
      }
    });
    assert.equal(response.status, 422);
  }
});
test("preflight rejects property links outside the official JameenGhar domain", async () => {
  const response = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.example/property/test-1",
      publicData: { title: "Jaipur flat" }
    }
  });
  assert.equal(response.status, 400);
});
test("approved listing stays blocked until voice-over and privacy checks pass", async () => {
  const response = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.com/property/test-1",
      publicData: { title: "Jaipur plot", city: "Jaipur" }
    }
  });
  assert.equal(response.status, 202);
  const data = await response.json();
  assert.equal(data.status, "blocked_pending_media");
  assert.equal(data.publishingEnabled, false);
});

test("preflight never publishes even when media checks pass", async () => {
  const response = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.com/property/test-1",
      renderedVideoUrl: "https://ik.imagekit.io/5fto8udph/rendered/test-1.mp4",
      audioVoiceoverVerified: true, privacyPreflightPassed: true,
      publicData: { title: "Jaipur plot", city: "Jaipur" }
    }
  });
  assert.equal(response.status, 202);
  const data = await response.json();
  assert.equal(data.status, "ready_for_platform_integration");
  assert.equal(data.publishingEnabled, false);
});


test("preflight rejects non-numeric prices and unapproved rendered-video hosts", async () => {
  const invalidPrice = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.com/property/test-1",
      publicData: { title: "Jaipur flat", price: "call for price" }
    }
  });
  assert.equal(invalidPrice.status, 422);

  const invalidVideo = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.com/property/test-1",
      renderedVideoUrl: "https://cdn.example.com/video.mp4",
      audioVoiceoverVerified: true, privacyPreflightPassed: true,
      publicData: { title: "Jaipur flat", price: 5000000 }
    }
  });
  assert.equal(invalidVideo.status, 400);
});
test("preflight rejects lookalike ImageKit asset hosts", async () => {
  const response = await call("/preflight", {
    method: "POST", token: env.SOCIAL_PUBLISHER_SECRET,
    body: {
      ownerApproved: true, websitePublished: true, propertyId: "test-1",
      propertyUrl: "https://jameenghar.com/property/test-1",
      publicData: { title: "Jaipur flat", photoUrls: ["https://ik.imagekit.io.evil.example/photo.jpg"] }
    }
  });
  assert.equal(response.status, 422);
});
test("approved-job verification route rejects missing Firebase configuration", async () => {
  const response = await worker.fetch(
    new Request("https://social-publisher.test/verify-approved", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer dummy-firebase-id-token" },
      body: JSON.stringify({ marketplacePropertyId: "test-123" })
    }),
    {}
  );
  assert.equal(response.status, 401);
  const data = await response.json();
  assert.match(data.error, /configuration is missing/i);
});

test("verify-approved identifies the Firestore check that denied access without exposing provider details", async () => {
  const ownerUid = "P46WrdzpVWVHVC4t6vqIOYcZfxC3";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    if (String(input).includes("identitytoolkit.googleapis.com")) {
      return new Response(JSON.stringify({ users: [{ localId: ownerUid, disabled: false }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: { message: "Missing or insufficient permissions." } }), { status: 403 });
  };
  try {
    const response = await worker.fetch(
      new Request("https://social-publisher.test/verify-approved", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer valid-owner-test-token" },
        body: JSON.stringify({ marketplacePropertyId: "listing-1" })
      }),
      { FIREBASE_API_KEY: "test-api-key", FIREBASE_PROJECT_ID: "jameenghar-ffdfd" }
    );
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.match(data.error, /marketplace approval record \(403\)/i);
    assert.equal(JSON.stringify(data).includes("Missing or insufficient permissions"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("verify-approved CORS preflight allows only the official Owner workspace origin", async () => {
  const allowed = await worker.fetch(new Request("https://social-publisher.test/verify-approved", {
    method: "OPTIONS",
    headers: {
      origin: "https://jameenghar.com",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization,content-type"
    }
  }), {});
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://jameenghar.com");
  assert.equal(allowed.headers.get("access-control-allow-methods"), "POST, OPTIONS");
  assert.equal(allowed.headers.get("access-control-allow-headers"), "authorization, content-type");
  assert.equal(allowed.headers.get("vary"), "Origin");

  const denied = await worker.fetch(new Request("https://social-publisher.test/verify-approved", {
    method: "OPTIONS",
    headers: { origin: "https://untrusted.example", "access-control-request-method": "POST" }
  }), {});
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
});

test("verify-approved applies CORS to the actual Owner-authenticated response only for the official origin", async () => {
  const response = await worker.fetch(new Request("https://social-publisher.test/verify-approved", {
    method: "POST",
    headers: {
      origin: "https://jameenghar.com",
      authorization: "Bearer invalid-firebase-id-token",
      "content-type": "application/json"
    },
    body: JSON.stringify({ marketplacePropertyId: "test-123" })
  }), {});
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://jameenghar.com");
  assert.equal(response.headers.get("vary"), "Origin");
});


test("verify-approved accepts a fully matching Owner-approved and published record set", async () => {
  const ownerUid = "P46WrdzpVWVHVC4t6vqIOYcZfxC3";
  const sourceVideoUrl = "https://ik.imagekit.io/5fto8udph/property/original.webm";
  const fields = {
    marketplaceProperties: {
      status: { stringValue: "active" },
      proofStatus: { stringValue: "approved" },
      reviewedBy: { stringValue: ownerUid },
      proofDocumentId: { stringValue: "proof-1" },
      videoUrl: { stringValue: sourceVideoUrl },
      videoDurationSeconds: { doubleValue: 20 }
    },
    socialPublishing: {
      websiteStatus: { stringValue: "published" },
      propertyId: { stringValue: "smart_listing-1" },
      marketplacePropertyId: { stringValue: "listing-1" },
      sourceVideoUrl: { stringValue: sourceVideoUrl },
      sourceVideoDurationSeconds: { doubleValue: 20 },
      productionStatus: { stringValue: "awaiting_renderer" },
      channels: { mapValue: { fields: {} } }
    },
    marketplacePrivate: {
      proofStatus: { stringValue: "approved" },
      recordId: { stringValue: "listing-1" },
      recordType: { stringValue: "seller_property" },
      reviewedBy: { stringValue: ownerUid },
      proofFileId: { stringValue: "private-proof-file-id" }
    },
    properties: {
      isPublished: { booleanValue: true },
      sourceMarketplacePropertyId: { stringValue: "listing-1" },
      approvedBy: { stringValue: ownerUid },
      videoUrl: { stringValue: sourceVideoUrl },
      videoDurationSeconds: { doubleValue: 20 },
      title: { stringValue: "Approved Jaipur flat" },
      city: { stringValue: "Jaipur" },
      price: { doubleValue: 5000000 },
      photoUrls: { arrayValue: { values: [{ stringValue: "https://ik.imagekit.io/5fto8udph/property/front.webp" }] } }
    }
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("identitytoolkit.googleapis.com")) {
      return new Response(JSON.stringify({ users: [{ localId: ownerUid, disabled: false }] }), { status: 200 });
    }
    const segments = new URL(url).pathname.split("/");
    const documentIndex = segments.indexOf("documents");
    const collection = segments[documentIndex + 1];
    const documentId = segments[documentIndex + 2];
    if (!collection || !documentId) return new Response("not found", { status: 404 });
    const expected = {
      marketplaceProperties: "listing-1",
      socialPublishing: "listing-1",
      marketplacePrivate: "proof-1",
      properties: "smart_listing-1"
    };
    if (documentId !== expected[collection]) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify({ fields: fields[collection] }), { status: 200 });
  };

  try {
    const response = await worker.fetch(
      new Request("https://social-publisher.test/verify-approved", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer valid-owner-test-token"
        },
        body: JSON.stringify({ marketplacePropertyId: "listing-1" })
      }),
      { FIREBASE_API_KEY: "test-api-key", FIREBASE_PROJECT_ID: "jameenghar-ffdfd" }
    );
    const data = await response.clone().json();
    assert.equal(response.status, 200, JSON.stringify(data));
    assert.equal(data.status, "approved_job_verified");
    assert.equal(data.publishingEnabled, false);
    assert.equal(data.sourceVideoUrl, sourceVideoUrl);
    assert.equal(data.publicData.title, "Approved Jaipur flat");
    assert.equal("mapPin" in data.publicData, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("Meta Instagram readiness verifies only the confirmed account and required publishing scopes", async () => {
  const originalFetch = globalThis.fetch;
  const token = "never-return-this-test-token";
  const pageToken = "never-return-this-page-token";
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.hostname === "identitytoolkit.googleapis.com") {
      return new Response(JSON.stringify({ users: [{ localId: "P46WrdzpVWVHVC4t6vqIOYcZfxC3", disabled: false }] }), { status: 200 });
    }
    const requestToken = url.searchParams.get("access_token");
    assert.ok(requestToken === token || requestToken === pageToken, "Only the two configured Meta test tokens may be used.");
    if (requestToken === pageToken && url.pathname.endsWith("/me")) {
      return new Response(JSON.stringify({ id: "1467068986494076", name: "Jameenghar.com" }), { status: 200 });
    }
    if (url.pathname.endsWith("/me/permissions")) {
      return new Response(JSON.stringify({ data: [
        { permission: "pages_show_list", status: "granted" },
        { permission: "pages_manage_posts", status: "granted" },
        { permission: "instagram_basic", status: "granted" },
        { permission: "instagram_content_publish", status: "granted" },
        { permission: "pages_read_engagement", status: "granted" }
      ] }), { status: 200 });
    }
    if (url.pathname.endsWith("/1467068986494076")) {
      assert.equal(url.searchParams.get("fields"), "id,name,instagram_business_account");
      return new Response(JSON.stringify({
        id: "1467068986494076", name: "Jameenghar.com",
        instagram_business_account: { id: "17841430214352696" }
      }), { status: 200 });
    }
    assert.equal(url.searchParams.get("fields"), "id,username");
    return new Response(JSON.stringify({
      id: "17841430214352696", username: "jameenghar.co"
    }), { status: 200 });
  };
  try {
    const response = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
      method: "POST",
      headers: { authorization: "Bearer valid-owner-firebase-token", origin: "https://jameenghar.com" }
    }), {
      FIREBASE_API_KEY: "test-api-key",
      FIREBASE_PROJECT_ID: "jameenghar-ffdfd",
      META_ACCESS_TOKEN: token,
      META_PAGE_ACCESS_TOKEN: pageToken,
      META_PAGE_ID: "1467068986494076",
      META_INSTAGRAM_USER_ID: "17841430214352696"
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.status, "meta_assets_verified");
    assert.equal(data.assets.instagram.username, "jameenghar.co");
    assert.equal(data.assets.facebookPage.id, "1467068986494076");
    assert.equal(data.publishingEnabled, false);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://jameenghar.com");
    assert.equal(JSON.stringify(data).includes(token), false);
    assert.equal(JSON.stringify(data).includes(pageToken), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Meta readiness requires the fixed Firebase Owner and restricts browser access to the Owner workspace", async () => {
  const denied = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
    method: "POST",
    headers: { authorization: "Bearer invalid-firebase-id-token" }
  }), {});
  assert.equal(denied.status, 401);

  const allowed = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
    method: "OPTIONS",
    headers: { origin: "https://jameenghar.com", "access-control-request-method": "POST" }
  }), {});
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://jameenghar.com");

  const blocked = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
    method: "OPTIONS",
    headers: { origin: "https://untrusted.example", "access-control-request-method": "POST" }
  }), {});
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get("access-control-allow-origin"), null);
});

test("Meta readiness fails closed when Facebook Page publishing permission is absent", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.hostname === "identitytoolkit.googleapis.com") {
      return new Response(JSON.stringify({ users: [{ localId: "P46WrdzpVWVHVC4t6vqIOYcZfxC3", disabled: false }] }), { status: 200 });
    }
    if (url.searchParams.get("access_token") === "test-page-token" && url.pathname.endsWith("/me")) {
      return new Response(JSON.stringify({ id: "1467068986494076", name: "Jameenghar.com" }), { status: 200 });
    }
    if (url.pathname.endsWith("/me/permissions")) {
      return new Response(JSON.stringify({ data: [
        { permission: "pages_show_list", status: "granted" },
        { permission: "instagram_basic", status: "granted" },
        { permission: "instagram_content_publish", status: "granted" },
        { permission: "pages_read_engagement", status: "granted" }
      ] }), { status: 200 });
    }
    if (url.pathname.endsWith("/1467068986494076")) {
      return new Response(JSON.stringify({
        id: "1467068986494076", name: "Jameenghar.com",
        instagram_business_account: { id: "17841430214352696" }
      }), { status: 200 });
    }
    return new Response(JSON.stringify({
      id: "17841430214352696", username: "jameenghar.co"
    }), { status: 200 });
  };
  try {
    const response = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
      method: "POST",
      headers: { authorization: "Bearer valid-owner-firebase-token" }
    }), {
      FIREBASE_API_KEY: "test-api-key",
      FIREBASE_PROJECT_ID: "jameenghar-ffdfd",
      META_ACCESS_TOKEN: "test-token",
      META_PAGE_ACCESS_TOKEN: "test-page-token",
      META_PAGE_ID: "1467068986494076",
      META_INSTAGRAM_USER_ID: "17841430214352696"
    });
    const data = await response.json();
    assert.equal(response.status, 409);
    assert.equal(data.status, "missing_permissions");
    assert.deepEqual(data.missingPermissions, ["pages_manage_posts"]);
    assert.equal(data.publishingEnabled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("Meta readiness fails closed when the separate Page Access Token is missing", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    users: [{ localId: "P46WrdzpVWVHVC4t6vqIOYcZfxC3", disabled: false }]
  }), { status: 200 });
  try {
  const response = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
    method: "POST",
    headers: { authorization: "Bearer valid-owner-firebase-token" }
  }), {
    FIREBASE_API_KEY: "test-api-key",
    FIREBASE_PROJECT_ID: "jameenghar-ffdfd",
    META_ACCESS_TOKEN: "user-token",
    META_PAGE_ID: "1467068986494076",
    META_INSTAGRAM_USER_ID: "17841430214352696"
  });
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.status, "not_configured");
  assert.deepEqual(data.missing, ["META_PAGE_ACCESS_TOKEN secret (Page Access Token)"]);
  assert.equal(data.publishingEnabled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Meta readiness rejects a Page Access Token belonging to another asset", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.hostname === "identitytoolkit.googleapis.com") {
      return new Response(JSON.stringify({ users: [{ localId: "P46WrdzpVWVHVC4t6vqIOYcZfxC3", disabled: false }] }), { status: 200 });
    }
    if (url.searchParams.get("access_token") === "wrong-page-token") {
      return new Response(JSON.stringify({ id: "999999", name: "Different Page" }), { status: 200 });
    }
    if (url.pathname.endsWith("/me/permissions")) {
      return new Response(JSON.stringify({ data: [
        { permission: "pages_show_list", status: "granted" },
        { permission: "pages_manage_posts", status: "granted" },
        { permission: "instagram_basic", status: "granted" },
        { permission: "instagram_content_publish", status: "granted" },
        { permission: "pages_read_engagement", status: "granted" }
      ] }), { status: 200 });
    }
    if (url.pathname.endsWith("/1467068986494076")) {
      return new Response(JSON.stringify({
        id: "1467068986494076", name: "Jameenghar.com",
        instagram_business_account: { id: "17841430214352696" }
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: "17841430214352696", username: "jameenghar.co" }), { status: 200 });
  };
  try {
    const response = await worker.fetch(new Request("https://social-publisher.test/meta/instagram/readiness", {
      method: "POST",
      headers: { authorization: "Bearer valid-owner-firebase-token" }
    }), {
      FIREBASE_API_KEY: "test-api-key",
      FIREBASE_PROJECT_ID: "jameenghar-ffdfd",
      META_ACCESS_TOKEN: "user-token",
      META_PAGE_ACCESS_TOKEN: "wrong-page-token",
      META_PAGE_ID: "1467068986494076",
      META_INSTAGRAM_USER_ID: "17841430214352696"
    });
    const data = await response.json();
    assert.equal(response.status, 409);
    assert.equal(data.status, "blocked");
    assert.equal(data.publishingEnabled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("connector readiness requires Owner authentication and reports missing provider credentials without publishing", async () => {
  const unauthorized = await worker.fetch(new Request("https://social-publisher.test/connectors/readiness", {
    method: "POST"
  }), {});
  assert.equal(unauthorized.status, 401);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    users: [{ localId: "P46WrdzpVWVHVC4t6vqIOYcZfxC3", disabled: false }]
  }), { status: 200 });
  try {
    const response = await worker.fetch(new Request("https://social-publisher.test/connectors/readiness", {
      method: "POST",
      headers: { authorization: "Bearer valid-owner-firebase-token" }
    }), { FIREBASE_API_KEY: "test-api-key", FIREBASE_PROJECT_ID: "jameenghar-ffdfd" });
    const data = await response.json();
    assert.equal(response.status, 409);
    assert.deepEqual(data.connectors.youtube.missing, [
      "YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN", "YOUTUBE_CHANNEL_ID"
    ]);
    assert.deepEqual(data.connectors.linkedin.missing, [
      "LINKEDIN_ACCESS_TOKEN", "LINKEDIN_ORGANIZATION_ID", "LINKEDIN_VERSION"
    ]);
    assert.equal(data.publishingEnabled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("connector readiness verifies the configured YouTube channel and LinkedIn organization without posting", async () => {
  const originalFetch = globalThis.fetch;
  const ownerUid = "P46WrdzpVWVHVC4t6vqIOYcZfxC3";
  const env = {
    FIREBASE_API_KEY: "test-api-key", FIREBASE_PROJECT_ID: "jameenghar-ffdfd",
    YOUTUBE_CLIENT_ID: "google-client-id", YOUTUBE_CLIENT_SECRET: "google-client-secret",
    YOUTUBE_REFRESH_TOKEN: "google-refresh-token", YOUTUBE_CHANNEL_ID: "UCjameenghar",
    LINKEDIN_ACCESS_TOKEN: "linkedin-private-token", LINKEDIN_ORGANIZATION_ID: "123456",
    LINKEDIN_VERSION: "202611"
  };
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "identitytoolkit.googleapis.com") {
      return new Response(JSON.stringify({ users: [{ localId: ownerUid, disabled: false }] }), { status: 200 });
    }
    if (url.hostname === "oauth2.googleapis.com") {
      assert.equal(options.method, "POST");
      const form = new URLSearchParams(options.body);
      assert.equal(form.get("grant_type"), "refresh_token");
      return new Response(JSON.stringify({ access_token: "test-youtube-access-token" }), { status: 200 });
    }
    if (url.hostname === "youtube.googleapis.com") {
      assert.equal(url.searchParams.get("mine"), "true");
      assert.equal(options.headers.authorization, "Bearer test-youtube-access-token");
      return new Response(JSON.stringify({ items: [{
        id: "UCjameenghar", snippet: { title: "JameenGhar" }
      }] }), { status: 200 });
    }
    if (url.hostname === "api.linkedin.com") {
      assert.equal(url.pathname, "/rest/organizations/123456");
      assert.equal(options.headers.authorization, "Bearer linkedin-private-token");
      assert.equal(options.headers["linkedin-version"], "202611");
      return new Response(JSON.stringify({ id: 123456, localizedName: { en_US: "JameenGhar" } }), { status: 200 });
    }
    throw new Error("Unexpected network request");
  };
  try {
    const response = await worker.fetch(new Request("https://social-publisher.test/connectors/readiness", {
      method: "POST",
      headers: { authorization: "Bearer valid-owner-firebase-token", origin: "https://jameenghar.com" }
    }), env);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.connectors.youtube.status, "youtube_channel_verified");
    assert.equal(data.connectors.youtube.account.channelId, "UCjameenghar");
    assert.equal(data.connectors.linkedin.status, "linkedin_organization_verified");
    assert.equal(data.connectors.linkedin.account.name, "JameenGhar");
    assert.equal(data.publishingEnabled, false);
    assert.equal(JSON.stringify(data).includes("private-token"), false);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://jameenghar.com");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("publishing endpoint is disabled by default", async () => {
  const response = await call("/publish-approved", { method: "POST", body: { platform: "facebook" } });
  assert.equal(response.status, 423);
});

test("automatic sharing requires exact Owner consent, public facts and selected channels", () => {
  const approved = { sourceVideoUrl: "https://ik.imagekit.io/test/source.mp4",
    publicData: { propertyType: "Flat", city: "Jaipur", price: 5000000 } };
  const channels = ["facebook", "instagram", "youtube"];
  const job = { selectedChannels: channels, autoPublishConsent: {
    version: 1, reviewedBy: "P46WrdzpVWVHVC4t6vqIOYcZfxC3", reviewedPublicContent: true,
    sourceVideoUrl: approved.sourceVideoUrl, channels, publicYouTube: true,
    publicFacts: { ...approved.publicData }
  }};
  assert.equal(autoConsentMatches(job, approved), true);
  for (const change of [
    j => { j.autoPublishConsent.reviewedBy = "other"; },
    j => { j.autoPublishConsent.publicYouTube = false; },
    j => { j.selectedChannels.push("linkedin"); },
    j => { j.autoPublishConsent.sourceVideoUrl = "https://ik.imagekit.io/test/other.mp4"; },
    j => { j.autoPublishConsent.publicFacts.city = "Other"; }
  ]) {
    const copy = structuredClone(job); change(copy);
    assert.equal(autoConsentMatches(copy, approved), false);
  }
  const unsafe = structuredClone(approved), unsafeJob = structuredClone(job);
  unsafe.publicData.locality = "owner@example.com";
  unsafeJob.autoPublishConsent.publicFacts.locality = unsafe.publicData.locality;
  assert.equal(autoConsentMatches(unsafeJob, unsafe), false);
});

