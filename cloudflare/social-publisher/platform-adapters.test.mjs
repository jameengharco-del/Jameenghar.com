import test from "node:test";
import assert from "node:assert/strict";
import { publishLinkedIn, publishMetaFacebook, publishMetaInstagram, publishYouTube } from "./platform-adapters.js";

const videoUrl = "https://ik.imagekit.io/jameenghar/test-render.mp4";
const item = { videoUrl, title: "Verified home", description: "Verified facts only. https://jameenghar.com" };
const bytes = new Uint8Array([0, 1, 2, 3]);
function jsonResponse(value, status = 200, headers = {}) {
  return new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json", ...headers } });
}
function videoResponse() {
  return new Response(bytes, { headers: { "content-type": "video/mp4", "content-length": String(bytes.length) } });
}

test("every platform adapter remains blocked while publishing is disabled", async () => {
  const env = { PUBLISHING_ENABLED: "false" };
  for (const publish of [publishYouTube, publishLinkedIn, publishMetaFacebook, publishMetaInstagram]) {
    await assert.rejects(() => publish(env, item, () => { throw new Error("network must not be used"); }), /Publishing is disabled/);
  }
});

test("YouTube adapter uploads with explicit private visibility", async () => {
  const env = { PUBLISHING_ENABLED: "true", YOUTUBE_CLIENT_ID: "id", YOUTUBE_CLIENT_SECRET: "secret",
    YOUTUBE_REFRESH_TOKEN: "refresh", YOUTUBE_CHANNEL_ID: "UC123" };
  const seen = [];
  const fakeFetch = async (url, options = {}) => {
    seen.push({ url: String(url), options });
    if (String(url).includes("oauth2.googleapis.com")) return jsonResponse({ access_token: "test-token" });
    if (String(url) === videoUrl) return videoResponse();
    if (String(url).includes("uploadType=resumable")) return new Response(null, { status: 200,
      headers: { location: "https://youtube.googleapis.com/upload/session/1" } });
    if (String(url).includes("/upload/session/1")) return jsonResponse({ id: "abc123" }, 201);
    throw new Error("unexpected URL " + url);
  };
  const result = await publishYouTube(env, item, fakeFetch);
  assert.equal(result.id, "abc123");
  assert.equal(result.privacy, "private");
  const init = seen.find(x => x.url.includes("uploadType=resumable"));
  assert.equal(JSON.parse(init.options.body).status.privacyStatus, "private");
});

test("YouTube public visibility requires an explicit public request", async () => {
  const env = { PUBLISHING_ENABLED: "true", YOUTUBE_CLIENT_ID: "id", YOUTUBE_CLIENT_SECRET: "secret",
    YOUTUBE_REFRESH_TOKEN: "refresh", YOUTUBE_CHANNEL_ID: "UC123" };
  let visibility;
  const fakeFetch = async (url, options = {}) => {
    if (String(url).includes("oauth2.googleapis.com")) return jsonResponse({ access_token: "test-token" });
    if (String(url) === videoUrl) return videoResponse();
    if (String(url).includes("uploadType=resumable")) {
      visibility = JSON.parse(options.body).status.privacyStatus;
      return new Response(null, { headers: { location: "https://youtube.googleapis.com/upload/session/1" } });
    }
    if (String(url).includes("/upload/session/1")) return jsonResponse({ id: "abc123" }, 201);
    throw new Error("Unexpected request");
  };
  const result = await publishYouTube(env, { ...item, privacyStatus: "public" }, fakeFetch);
  assert.equal(visibility, "public");
  assert.equal(result.privacy, "public");
});

test("LinkedIn adapter uploads chunks, finalizes, then creates an organization post", async () => {
  const env = { PUBLISHING_ENABLED: "true", LINKEDIN_ACCESS_TOKEN: "test-token",
    LINKEDIN_ORGANIZATION_ID: "144259707", LINKEDIN_VERSION: "202611" };
  const seen = [];
  const fakeFetch = async (url, options = {}) => {
    seen.push({ url: String(url), options });
    if (String(url) === videoUrl) return videoResponse();
    if (String(url).includes("videos?action=initializeUpload")) return jsonResponse({ value: {
      video: "urn:li:video:test", uploadInstructions: [{ uploadUrl: "https://www.linkedin.com/upload/1", firstByte: 0, lastByte: 3 }]
    } });
    if (String(url).includes("/upload/1")) return new Response(null, { status: 200 });
    if (String(url).includes("videos?action=finalizeUpload")) return jsonResponse({ value: true });
    if (String(url).endsWith("/rest/posts")) return new Response(null, { status: 201, headers: { "x-restli-id": "urn:li:share:test" } });
    throw new Error("unexpected URL " + url);
  };
  const result = await publishLinkedIn(env, item, fakeFetch);
  assert.equal(result.id, "urn:li:share:test");
  assert.equal(seen.filter(x => x.url.includes("/upload/1")).length, 1);
  const post = seen.find(x => x.url.endsWith("/rest/posts"));
  assert.equal(JSON.parse(post.options.body).author, "urn:li:organization:144259707");
});

test("Meta adapters only publish the approved media URL and linked assets", async () => {
  const env = { PUBLISHING_ENABLED: "true", META_PAGE_ACCESS_TOKEN: "test-token",
    META_PAGE_ID: "1467068986494076", META_INSTAGRAM_USER_ID: "17841430214352696", META_GRAPH_API_VERSION: "v27.0" };
  const seen = [];
  const fakeFetch = async (url, options = {}) => {
    seen.push({ url: String(url), options });
    if (String(url).endsWith("/media") && String(url).includes("instagram")) return jsonResponse({ id: "container" });
    if (String(url).endsWith("/media_publish")) return jsonResponse({ id: "ig-post" });
    if (String(url).includes("/container?")) return jsonResponse({ status_code: "FINISHED" });
    if (String(url).endsWith("/video_reels")) {
      const body = new URLSearchParams(options.body);
      if (body.get("upload_phase") === "start") return jsonResponse({ video_id: "fb-video", upload_url: "https://rupload.facebook.com/video-upload/fb-video" });
      return jsonResponse({ success: true, post_id: "fb-post" });
    }
    if (String(url).startsWith("https://rupload.facebook.com/")) return new Response(null, { status: 200 });
    // Test routing uses the actual Instagram path shape.
    if (String(url).includes("/17841430214352696/media")) return jsonResponse({ id: "container" });
    throw new Error("unexpected URL " + url);
  };
  assert.equal((await publishMetaInstagram(env, item, fakeFetch)).id, "ig-post");
  assert.equal((await publishMetaFacebook(env, item, fakeFetch)).id, "fb-post");
  assert.ok(seen.some(x => x.options.body instanceof URLSearchParams &&
    [...x.options.body.values()].includes(videoUrl)));
});

test("adapters reject unapproved media hosts before calling providers", async () => {
  const env = { PUBLISHING_ENABLED: "true", YOUTUBE_CLIENT_ID: "id", YOUTUBE_CLIENT_SECRET: "secret",
    YOUTUBE_REFRESH_TOKEN: "refresh", YOUTUBE_CHANNEL_ID: "UC123" };
  await assert.rejects(() => publishYouTube(env, { ...item, videoUrl: "https://evil.example/video.mp4" },
    () => { throw new Error("network must not be used"); }), /approved HTTPS media host/);
});

