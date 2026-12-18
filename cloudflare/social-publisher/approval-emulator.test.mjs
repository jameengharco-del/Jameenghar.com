import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, writeBatch } from "firebase/firestore";
import worker from "./worker.js";

test("Worker verifies an approved job against Firestore rules and keeps publishing disabled", async () => {
  const db = testEnv.authenticatedContext(ownerUid, { email_verified: true }).firestore();
  await commitOwnerApproval(db);
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = encode({ alg: "none", typ: "JWT" }) + "." + encode({
    iss: "https://securetoken.google.com/" + projectId, aud: projectId,
    sub: ownerUid, user_id: ownerUid, iat: now, exp: now + 3600, auth_time: now,
    firebase: { sign_in_provider: "custom", identities: {} }
  }) + ".";
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  assert.ok(emulator, "Run this test through the Firestore Emulator");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input);
    if (url.hostname === "identitytoolkit.googleapis.com") {
      const supplied = JSON.parse(init.body).idToken;
      return Response.json(supplied === token ? { users: [{ localId: ownerUid }] } : {}, {
        status: supplied === token ? 200 : 401
      });
    }
    if (url.hostname === "firestore.googleapis.com") {
      return originalFetch("http://" + emulator + url.pathname, init);
    }
    throw new Error("Unexpected external request in emulator test");
  };
  const env = { FIREBASE_PROJECT_ID: projectId, FIREBASE_API_KEY: "emulator-only", PUBLISHING_ENABLED: "false" };
  const request = (path, bearer = token) => new Request("https://worker.test" + path, {
    method: "POST", headers: { authorization: "Bearer " + bearer, "content-type": "application/json" },
    body: JSON.stringify({ marketplacePropertyId: listingId })
  });
  try {
    const verified = await worker.fetch(request("/verify-approved"), env);
    assert.equal(verified.status, 200);
    const result = await verified.json();
    assert.equal(result.status, "approved_job_verified");
    assert.equal(result.marketplacePropertyId, listingId);
    assert.equal(result.publishingEnabled, false);
    assert.equal((await worker.fetch(request("/verify-approved", "invalid"), env)).status, 401);
    assert.equal((await worker.fetch(request("/publish-approved"), env)).status, 423);
    const publishRequest = platform => new Request("https://worker.test/publish-approved", {
      method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ marketplacePropertyId: listingId, platform })
    });
    const enabled = { ...env, PUBLISHING_ENABLED: "true" };
    for (const platform of ["facebook", "instagram", "youtube", "linkedin"]) {
      const pending = await worker.fetch(publishRequest(platform), enabled);
      assert.equal(pending.status, 409, "Unrendered jobs must remain blocked");
    }
    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), "marketplaceProperties", listingId), { demoTestOnly: true }, { merge: true });
    });
    const demo = await worker.fetch(request("/verify-approved"), env);
    assert.equal(demo.status, 409);
    assert.equal((await demo.json()).reason, "Demo properties cannot be shared.");
    for (const platform of ["facebook", "instagram", "youtube", "linkedin"]) {
      assert.equal((await worker.fetch(publishRequest(platform), enabled)).status, 409,
        "Demo jobs must never be shared");
    }
    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), "marketplacePrivate", proofId), { proofStatus: "revoked" }, { merge: true });
    });
    const blocked = await worker.fetch(request("/verify-approved"), env);
    assert.equal(blocked.status, 409);
    assert.equal((await blocked.json()).status, "blocked");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const projectId = "demo-jameenghar-approval";
const ownerUid = "P46WrdzpVWVHVC4t6vqIOYcZfxC3";
const listingId = "emulator-listing-001";
const proofId = "emulator-proof-001";
let testEnv;

test("automatic publishing preflights, claims once and rejects changed consent with mocked providers", async () => {
  const db = testEnv.authenticatedContext(ownerUid, { email_verified: true }).firestore();
  await commitOwnerApproval(db);
  const listing = approvedListing();
  const keys = ["propertyType", "transactionType", "city", "locality", "area", "price", "facing", "roadWidth"];
  const publicFacts = Object.fromEntries(keys.map(key => [key, listing[key] ?? null]));
  const sourceVideoUrl = listing.videoUrl;
  await setDoc(doc(db, "socialPublishing", listingId), {
    selectedChannels: ["youtube"], productionStatus: "rendered", audioStatus: "ai_voiceover_generated",
    privacyReviewStatus: "source_approved", renderedFromSourceVideoUrl: sourceVideoUrl,
    renderedVideoUrl: "https://ik.imagekit.io/5fto8udph/test/rendered.mp4",
    autoPublishConsent: { version: 1, reviewedBy: ownerUid, reviewedPublicContent: true,
      sourceVideoUrl, channels: ["youtube"], publicYouTube: true, publicFacts }
  }, { merge: true });
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = encode({ alg: "none", typ: "JWT" }) + "." + encode({
    iss: "https://securetoken.google.com/" + projectId, aud: projectId, sub: ownerUid,
    user_id: ownerUid, iat: now, exp: now + 3600, auth_time: now,
    firebase: { sign_in_provider: "custom", identities: {} }
  }) + ".";
  const originalFetch = globalThis.fetch;
  let providerWrites = 0, unexpected = 0, patchFailure = "";
  globalThis.fetch = async (input, init) => {
    const url = new URL(input);
    if (url.hostname === "identitytoolkit.googleapis.com") return Response.json({ users: [{ localId: ownerUid }] });
    if (url.hostname === "firestore.googleapis.com") {
      const response = await originalFetch("http://" + process.env.FIRESTORE_EMULATOR_HOST + url.pathname + url.search, init);
      if (url.pathname.endsWith("/documents:commit") && !response.ok) patchFailure = response.status + ": " + (await response.clone().text()).slice(0, 700);
      return response;
    }
    if (url.hostname === "oauth2.googleapis.com") return Response.json({ access_token: "fake" });
    if (url.hostname === "youtube.googleapis.com" && url.pathname === "/youtube/v3/channels")
      return Response.json({ items: [{ id: "UC-test" }] });
    if (url.hostname === "ik.imagekit.io") return new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "video/mp4", "content-length": "3" }
    });
    if (url.hostname === "youtube.googleapis.com" && url.pathname === "/upload/youtube/v3/videos") {
      providerWrites++;
      assert.equal(JSON.parse(init.body).status.privacyStatus, "public");
      return new Response(null, { headers: { location: "https://youtube.googleapis.com/upload/session/test" } });
    }
    if (url.hostname === "youtube.googleapis.com" && url.pathname === "/upload/session/test") {
      providerWrites++; return Response.json({ id: "test-video" }, { status: 201 });
    }
    unexpected++;
    throw new Error("Unexpected provider write");
  };
  const env = { FIREBASE_PROJECT_ID: projectId, FIREBASE_API_KEY: "test", PUBLISHING_ENABLED: "true",
    AUTO_PUBLISH_ENABLED: "true", YOUTUBE_CLIENT_ID: "test", YOUTUBE_CLIENT_SECRET: "test",
    YOUTUBE_REFRESH_TOKEN: "test", YOUTUBE_CHANNEL_ID: "UC-test" };
  const request = (dryRun = true) => new Request("https://worker.test/publish-approved", { method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ marketplacePropertyId: listingId, platform: "youtube", automatic: true, dryRun }) });
  try {
    const ready = await worker.fetch(request(), env);
    assert.equal(ready.status, 200);
    assert.equal((await ready.json()).status, "ready_to_publish");
    assert.equal(providerWrites, 0);
    const published = await worker.fetch(request(false), env);
    assert.equal(published.status, 200, JSON.stringify(await published.clone().json()) + " " + patchFailure);
    assert.equal((await published.json()).status, "published");
    assert.equal(providerWrites, 2);
    assert.equal((await worker.fetch(request(false), env)).status, 409);
    assert.equal(providerWrites, 2);
    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), "socialPublishing", listingId),
        { autoPublishConsent: { reviewedPublicContent: false } }, { merge: true });
    });
    assert.equal((await worker.fetch(request(), env)).status, 409);
    assert.equal(unexpected, 0);
  } finally { globalThis.fetch = originalFetch; }
});

before(async () => {
  const rules = await readFile(new URL("../../firestore.rules", import.meta.url), "utf8");
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules }
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "marketplaceProperties", listingId), {
      title: "Emulator-only Jaipur sample",
      transactionType: "sale",
      propertyType: "Residential",
      city: "Jaipur",
      locality: "Test locality",
      area: 120,
      areaUnit: "gaj",
      askingPrice: 5000000,
      photoUrls: [
        "https://ik.imagekit.io/5fto8udph/test/front.webp",
        "https://ik.imagekit.io/5fto8udph/test/interior.webp"
      ],
      photoTypes: ["front", "interior"],
      photoCount: 2,
      videoUrl: "https://ik.imagekit.io/5fto8udph/test/original.webm",
      videoDurationSeconds: 20,
      videoFileSize: 1000000,
      proofStatus: "pending",
      proofDocumentId: proofId,
      status: "pending_verification"
    });
    await setDoc(doc(db, "marketplacePrivate", proofId), {
      recordType: "seller_property",
      recordId: listingId,
      createdBy: "emulator-seller",
      proofFileId: "private-proof-ref",
      proofStatus: "pending"
    });
  });
});

function approvedListing() {
  return {
    title: "Emulator-only Jaipur sample",
    purpose: "Buy",
    transactionType: "sale",
    propertyType: "Residential",
    kind: "Residential",
    city: "Jaipur",
    locality: "Test locality",
    approxArea: "120 gaj",
    price: 5000000,
    area: "120 gaj",
    areaGaj: 120,
    facing: "North",
    roadWidth: "30 ft",
    photoUrls: [
      "https://ik.imagekit.io/5fto8udph/test/front.webp",
      "https://ik.imagekit.io/5fto8udph/test/interior.webp"
    ],
    photoTypes: ["front", "interior"],
    videoUrl: "https://ik.imagekit.io/5fto8udph/test/original.webm",
    videoDurationSeconds: 20,
    isPublished: true,
    verified: true,
    source: "smart-matching",
    sourceMarketplacePropertyId: listingId,
    approvedBy: ownerUid
  };
}

function socialJob() {
  const channels = Object.fromEntries(
    ["facebook", "instagram", "youtube", "linkedin"].map((name) => [
      name, { status: "awaiting_render", attemptCount: 0, postId: "" }
    ])
  );
  return {
    propertyId: "smart_" + listingId,
    marketplacePropertyId: listingId,
    propertyTitle: "Emulator-only Jaipur sample",
    websiteStatus: "published",
    sourceVideoUrl: "https://ik.imagekit.io/5fto8udph/test/original.webm",
    sourceVideoDurationSeconds: 20,
    productionStatus: "awaiting_renderer",
    audioStatus: "voiceover_pending",
    audioPolicy: { backgroundMusic: false, aiVoiceoverRequired: true },
    channels,
    selectedChannels: ["facebook", "instagram", "youtube", "linkedin"],
    status: "awaiting_renderer"
  };
}

async function commitOwnerApproval(db) {
  const batch = writeBatch(db);
  batch.update(doc(db, "marketplaceProperties", listingId), {
    status: "active", proofStatus: "approved", reviewedBy: ownerUid
  });
  batch.update(doc(db, "marketplacePrivate", proofId), {
    proofStatus: "approved", reviewedBy: ownerUid
  });
  batch.set(doc(db, "properties", "smart_" + listingId), approvedListing());
  batch.set(doc(db, "socialPublishing", listingId), socialJob());
  await batch.commit();
}

test("Owner approval atomically creates public listing and social queue in Firestore Emulator", async () => {
  const db = testEnv.authenticatedContext(ownerUid, { email_verified: true }).firestore();
  await assertSucceeds(commitOwnerApproval(db));

  const [marketplace, privateProof, publicListing, social] = await Promise.all([
    getDoc(doc(db, "marketplaceProperties", listingId)),
    getDoc(doc(db, "marketplacePrivate", proofId)),
    getDoc(doc(db, "properties", "smart_" + listingId)),
    getDoc(doc(db, "socialPublishing", listingId))
  ]);

  assert.equal(marketplace.data().status, "active");
  assert.equal(marketplace.data().proofStatus, "approved");
  assert.equal(privateProof.data().proofStatus, "approved");
  assert.equal(publicListing.data().isPublished, true);
  assert.equal(publicListing.data().sourceMarketplacePropertyId, listingId);
  assert.equal(social.data().websiteStatus, "published");
  assert.equal(social.data().propertyId, "smart_" + listingId);
  assert.equal(social.data().sourceVideoUrl, marketplace.data().videoUrl);
  assert.equal(social.data().sourceVideoDurationSeconds, marketplace.data().videoDurationSeconds);
});

test("non-Owner cannot publish or create a social queue; batch remains atomic", async () => {
  const db = testEnv.authenticatedContext("not-the-owner", { email_verified: true }).firestore();
  await assertFails(commitOwnerApproval(db));

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const adminDb = context.firestore();
    const [marketplace, proof, listing, social] = await Promise.all([
      getDoc(doc(adminDb, "marketplaceProperties", listingId)),
      getDoc(doc(adminDb, "marketplacePrivate", proofId)),
      getDoc(doc(adminDb, "properties", "smart_" + listingId)),
      getDoc(doc(adminDb, "socialPublishing", listingId))
    ]);
    assert.equal(marketplace.data().status, "pending_verification");
    assert.equal(proof.data().proofStatus, "pending");
    assert.equal(listing.exists(), false);
    assert.equal(social.exists(), false);
  });
});


test("Smart Matching Owner UI approval handler uses the same four-document publication schema", async () => {
  const ui = await readFile(new URL("../../smart-matching.html", import.meta.url), "utf8");
  const start = ui.indexOf("async function reviewProperty(");
  const end = ui.indexOf("async function getUploadAuth(", start);
  assert.notEqual(start, -1, "Owner reviewProperty handler must exist");
  assert.notEqual(end, -1, "Owner reviewProperty handler boundary must exist");
  const handler = ui.slice(start, end);

  for (const required of [
    'batch.update(marketplaceRef,{status:nextStatus,proofStatus,reviewedAt:serverTimestamp(),reviewedBy:currentUser.uid})',
    'batch.update(privateRef,{proofStatus,reviewedAt:serverTimestamp(),reviewedBy:currentUser.uid})',
    'batch.set(publicRef,publicListing)',
    'batch.set(socialRef,{',
    'isPublished:true',
    'sourceMarketplacePropertyId:id',
    'approvedBy:currentUser.uid',
    'websiteStatus:"published"',
    'propertyId:publicId',
    'marketplacePropertyId:id',
    'sourceVideoUrl:p.videoUrl||""',
    'sourceVideoDurationSeconds:Number(p.videoDurationSeconds||0)',
    'aiVoiceoverRequired:true',
    'backgroundMusic:false'
  ]) {
    assert.ok(handler.includes(required), "Owner approval handler is missing expected field/write: " + required);
  }
  assert.ok(!handler.includes("subtleLicensedInstrumentalEffectsAllowed:true"), "Owner approval must not permit instrumental/background music");
});


