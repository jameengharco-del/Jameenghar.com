import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, writeBatch } from "firebase/firestore";

const projectId = "demo-jameenghar-approval";
const ownerUid = "P46WrdzpVWVHVC4t6vqIOYcZfxC3";
const listingId = "emulator-listing-001";
const proofId = "emulator-proof-001";
let testEnv;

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
