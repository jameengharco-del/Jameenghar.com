import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./worker.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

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
