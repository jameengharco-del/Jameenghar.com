import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createContext, runInContext } from "node:vm";
import { randomUUID } from "node:crypto";

const html = await readFile(process.env.JG_UI_TEST_PATH || new URL("../../smart-matching.html", import.meta.url), "utf8");
const start = html.indexOf("const AUTO_SOCIAL_FACTS=");
const end = html.indexOf("function addPublishControls(", start);
assert.ok(start >= 0 && end > start);
const workflow = html.slice(start, end);

function fixture({ failPreflight = false, changedFacts = false } = {}) {
  const source = "https://ik.imagekit.io/test/source.mp4";
  const facts = { propertyType: "Flat", city: "Jaipur", price: 5000000 };
  const channels = ["facebook", "instagram", "youtube"];
  const job = { selectedChannels: channels, channels: Object.fromEntries(channels.map(p => [p, { status: "awaiting_render" }])),
    productionStatus: "awaiting_renderer", autoWorkflowStatus: "queued",
    autoPublishConsent: { version: 1, reviewedBy: "owner", reviewedPublicContent: true, sourceVideoUrl: source,
      channels, publicYouTube: true, publicFacts: { ...facts } } };
  const calls = [];
  const snap = () => ({ exists: () => true, data: () => structuredClone(job) });
  const context = createContext({
    isOwner: true, currentUser: { uid: "owner", getIdToken: async () => "test" },
    db: {}, doc: () => ({}), crypto: { randomUUID }, File, Date, structuredClone,
    serverTimestamp: () => 1, getDoc: async () => snap(),
    updateDoc: async (_, patch) => Object.assign(job, patch),
    runTransaction: async (_, fn) => fn({ get: async () => snap(), update: (_, patch) => Object.assign(job, patch) }),
    verifySocialJob: async () => ({ sourceVideoUrl: source, publicData: changedFacts ? { ...facts, city: "Other" } : facts }),
    uploadPublicFile: async () => ({ url: "https://ik.imagekit.io/test/rendered.mp4" }),
    loadSocialDeliveryQueue: async () => {},
    SOCIAL_WORKER: "https://worker.test", LOCAL_RENDERER: "http://localhost",
    fetch: async (url, options = {}) => {
      if (url.endsWith("/health")) return Response.json({ publishingEnabled: true, automaticPublishingEnabled: true });
      if (url.endsWith("/render-approved")) return Response.json({ propertyId: "listing", sourceVideoUrl: source,
        jobId: "render", voiceSeconds: 5, durationSeconds: 20 });
      if (url.includes("/render-file/")) return new Response(new Uint8Array([1, 2, 3]));
      if (url.endsWith("/publish-approved")) {
        const body = JSON.parse(options.body);
        calls.push([body.platform, body.dryRun]);
        if (failPreflight && body.dryRun && body.platform === "instagram")
          return Response.json({ status: "blocked" }, { status: 409 });
        if (!body.dryRun) job.channels[body.platform].status = "published";
        return Response.json({ status: body.dryRun ? "ready_to_publish" : "published" });
      }
      throw new Error("Unexpected request");
    }
  });
  runInContext(workflow, context);
  return { job, calls, run: () => context.runAutomaticSocialJob("listing") };
}

test("all selected channels preflight before publishing and a completed job never repeats", async () => {
  const f = fixture();
  await f.run();
  assert.equal(f.job.autoWorkflowStatus, "complete");
  assert.deepEqual(f.calls, [["facebook", true], ["instagram", true], ["youtube", true],
    ["facebook", false], ["instagram", false], ["youtube", false]]);
  await f.run();
  assert.equal(f.calls.length, 6);
});

test("failed preflight or changed Owner-reviewed facts prevent all publishing", async () => {
  for (const options of [{ failPreflight: true }, { changedFacts: true }]) {
    const f = fixture(options);
    await f.run();
    assert.equal(f.job.autoWorkflowStatus, "blocked");
    assert.ok(f.calls.every(([, dryRun]) => dryRun === true));
  }
});
