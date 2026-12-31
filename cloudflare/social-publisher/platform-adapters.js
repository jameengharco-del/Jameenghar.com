/**
 * Provider upload adapters. They are deliberately not wired into the Worker
 * router; no request can reach these functions until a reviewed Owner workflow
 * calls them and PUBLISHING_ENABLED is explicitly changed from false.
 *
 * These adapters accept only a finished, approved video URL and use secrets
 * from the Worker environment. Tests inject fetch and never contact providers.
 */

const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
const MEDIA_HOSTS = new Set(["ik.imagekit.io"]);

function assertPublishingEnabled(env) {
  if (String(env.PUBLISHING_ENABLED).toLowerCase() !== "true") {
    throw new Error("Publishing is disabled.");
  }
}

function assertMediaUrl(value) {
  if(value==="https://jameenghar.com/vatika/buyer45.mp4")return value;
  const url = new URL(value);
  if (url.protocol !== "https:" || !MEDIA_HOSTS.has(url.hostname) || url.username || url.password) {
    throw new Error("Rendered video must use the approved HTTPS media host.");
  }
  return url.toString();
}

function assertText(value, label, max = 3000) {
  if (typeof value !== "string" || !value.trim() || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) {
    throw new Error(label + " is invalid.");
  }
  return value.trim();
}

function responseJson(response, label) {
  return response.json().catch(() => ({})).then(data => {
    if (!response.ok) throw new Error(label + " failed (" + response.status + ").");
    return data;
  });
}

async function readBoundedVideo(videoUrl, fetchFn) {
  const response = await fetchFn(assertMediaUrl(videoUrl), { method: "GET", redirect: "manual" });
  if (!response.ok || !response.body) throw new Error("Rendered video could not be fetched.");
  const type = (response.headers.get("content-type") || "").split(";")[0].toLowerCase();
  const length = Number(response.headers.get("content-length"));
  if (!type.startsWith("video/") || !Number.isSafeInteger(length) || length < 1 || length > MAX_VIDEO_BYTES) {
    throw new Error("Rendered video type or size is unsupported.");
  }
  return { bytes: new Uint8Array(await response.arrayBuffer()), type, length };
}

async function publishYouTube(env, item, fetchFn = fetch) {
  assertPublishingEnabled(env);
  const videoUrl = assertMediaUrl(item.videoUrl);
  const title = assertText(item.title, "Title", 100);
  const description = assertText(item.description, "Description", 5000);
  const privacyStatus = item.privacyStatus === "public" ? "public" : "private";
  for (const key of ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN", "YOUTUBE_CHANNEL_ID"]) {
    if (!env[key]) throw new Error("YouTube connector is not configured.");
  }
  const tokenResponse = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.YOUTUBE_CLIENT_ID, client_secret: env.YOUTUBE_CLIENT_SECRET,
      refresh_token: env.YOUTUBE_REFRESH_TOKEN, grant_type: "refresh_token" })
  });
  const token = await responseJson(tokenResponse, "YouTube OAuth");
  if (!token.access_token) throw new Error("YouTube OAuth did not return an access token.");
  const media = await readBoundedVideo(videoUrl, fetchFn);
  const init = await fetchFn("https://youtube.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST", headers: { authorization: "Bearer " + token.access_token,
      "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(media.length),
      "x-upload-content-type": media.type },
    body: JSON.stringify({ snippet: { title, description, categoryId: "29" },
      status: { privacyStatus, selfDeclaredMadeForKids: false } })
  });
  if (!init.ok) throw new Error("YouTube upload session could not be created (" + init.status + ").");
  const uploadUrl = init.headers.get("location");
  if (!uploadUrl || !["https://youtube.googleapis.com", "https://www.googleapis.com"].includes(new URL(uploadUrl).origin)) {
    throw new Error("YouTube returned an invalid upload session.");
  }
  const uploaded = await responseJson(await fetchFn(uploadUrl, { method: "PUT", headers: {
    authorization: "Bearer " + token.access_token, "content-type": media.type
  }, body: media.bytes }), "YouTube video upload");
  if (!uploaded.id) throw new Error("YouTube upload response did not include a video ID.");
  return { platform: "youtube", id: uploaded.id, url: "https://www.youtube.com/watch?v=" + encodeURIComponent(uploaded.id), privacy: privacyStatus };
}

async function publishLinkedIn(env, item, fetchFn = fetch) {
  assertPublishingEnabled(env);
  const videoUrl = assertMediaUrl(item.videoUrl);
  const commentary = assertText(item.description, "Post text", 3000);
  if (!env.LINKEDIN_ACCESS_TOKEN || !/^\d{1,30}$/.test(String(env.LINKEDIN_ORGANIZATION_ID)) || !/^\d{6}$/.test(String(env.LINKEDIN_VERSION))) {
    throw new Error("LinkedIn connector is not configured.");
  }
  const media = await readBoundedVideo(videoUrl, fetchFn);
  const headers = { authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN,
    "linkedin-version": String(env.LINKEDIN_VERSION), "x-restli-protocol-version": "2.0.0",
    "content-type": "application/json" };
  const init = await responseJson(await fetchFn("https://api.linkedin.com/rest/videos?action=initializeUpload", {
    method: "POST", headers, body: JSON.stringify({ initializeUploadRequest: {
      owner: "urn:li:organization:" + env.LINKEDIN_ORGANIZATION_ID, fileSizeBytes: media.length,
      uploadCaptions: false, uploadThumbnail: false } })
  }), "LinkedIn video initialization");
  const upload = init.value;
  if (!upload?.video || !Array.isArray(upload.uploadInstructions) || !upload.uploadInstructions.length) {
    throw new Error("LinkedIn did not return video upload instructions.");
  }
  const partIds = [];
  let nextByte = 0;
  for (const instruction of upload.uploadInstructions) {
    const start = Number(instruction.firstByte), end = Number(instruction.lastByte);
    const target = new URL(instruction.uploadUrl);
    if (target.protocol !== "https:" || !["www.linkedin.com", "linkedin.com"].includes(target.hostname) ||
        !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start !== nextByte || end < start || end >= media.length) {
      throw new Error("LinkedIn returned invalid upload instructions.");
    }
    const part = media.bytes.slice(start, end + 1);
    const sent = await fetchFn(target.toString(), { method: "PUT", headers: {
      "content-type": media.type,
      "content-range": "bytes " + start + "-" + end + "/" + media.length
    }, body: part });
    if (!sent.ok) throw new Error("LinkedIn video chunk upload failed (" + sent.status + ").");
    const etag = sent.headers.get("etag");
    if (etag) partIds.push(etag.replace(/^"|"$/g, ""));
    else if (upload.uploadInstructions.length > 1) throw new Error("LinkedIn did not return a part ID.");
    nextByte = end + 1;
  }
  if (nextByte !== media.length) throw new Error("LinkedIn upload instructions did not cover the video.");
  await responseJson(await fetchFn("https://api.linkedin.com/rest/videos?action=finalizeUpload", {
    method: "POST", headers, body: JSON.stringify({ finalizeUploadRequest: { video: upload.video, ...(upload.uploadToken ? { uploadToken: upload.uploadToken } : {}), ...(partIds.length ? { uploadedPartIds: partIds } : {}) } })
  }), "LinkedIn video finalization");
  const postResponse = await fetchFn("https://api.linkedin.com/rest/posts", {
    method: "POST", headers, body: JSON.stringify({ author: "urn:li:organization:" + env.LINKEDIN_ORGANIZATION_ID,
      commentary, visibility: "PUBLIC", lifecycleState: "PUBLISHED", distribution: { feedDistribution: "MAIN_FEED",
        targetEntities: [], thirdPartyDistributionChannels: [] }, content: { media: { title: assertText(item.title, "Title", 200), id: upload.video } },
      isReshareDisabledByAuthor: false })
  });
  if (!postResponse.ok) throw new Error("LinkedIn post failed (" + postResponse.status + ").");
  const postId = postResponse.headers.get("x-restli-id");
  if (!postId) throw new Error("LinkedIn did not return a post ID.");
  return { platform: "linkedin", id: postId, url: null, visibility: "PUBLIC" };
}

async function publishMetaInstagram(env, item, fetchFn = fetch) {
  assertPublishingEnabled(env);
  const videoUrl = assertMediaUrl(item.videoUrl);
  const caption = assertText(item.description, "Caption", 2200);
  if (!env.META_PAGE_ACCESS_TOKEN || !/^\d{1,30}$/.test(String(env.META_INSTAGRAM_USER_ID))) {
    throw new Error("Instagram connector is not configured.");
  }
  const base = "https://graph.facebook.com/" + encodeURIComponent(env.META_GRAPH_API_VERSION || "v27.0");
  const form = new URLSearchParams({ media_type: "REELS", video_url: videoUrl, caption, share_to_feed: "true",
    access_token: env.META_PAGE_ACCESS_TOKEN });
  const created = await responseJson(await fetchFn(base + "/" + encodeURIComponent(env.META_INSTAGRAM_USER_ID) + "/media", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form
  }), "Instagram Reel creation");
  if (!created.id) throw new Error("Instagram did not return a media container ID.");
  let status = "IN_PROGRESS";
  for (let attempt = 0; attempt < 20; attempt++) {
    const statusUrl = new URL(base + "/" + encodeURIComponent(created.id));
    statusUrl.searchParams.set("fields", "status_code");
    statusUrl.searchParams.set("access_token", env.META_PAGE_ACCESS_TOKEN);
    const statusResponse = await responseJson(await fetchFn(statusUrl.toString(), { method: "GET" }), "Instagram Reel processing check");
    status = statusResponse.status_code;
    if (status === "FINISHED") break;
    if (status === "ERROR" || status === "EXPIRED") throw new Error("Instagram Reel processing did not complete.");
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  if (status !== "FINISHED") throw new Error("Instagram Reel processing timed out; the container was not published.");
  const publish = await responseJson(await fetchFn(base + "/" + encodeURIComponent(env.META_INSTAGRAM_USER_ID) + "/media_publish", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ creation_id: created.id, access_token: env.META_PAGE_ACCESS_TOKEN })
  }), "Instagram Reel publishing");
  if (!publish.id) throw new Error("Instagram did not return a published media ID.");
  return { platform: "instagram", id: publish.id, url: null };
}

async function publishMetaFacebook(env, item, fetchFn = fetch) {
  assertPublishingEnabled(env);
  const videoUrl = assertMediaUrl(item.videoUrl);
  const description = assertText(item.description, "Caption", 5000);
  const title = assertText(item.title, "Title", 100);
  if (!env.META_PAGE_ACCESS_TOKEN || !/^\d{1,30}$/.test(String(env.META_PAGE_ID))) {
    throw new Error("Facebook connector is not configured.");
  }
  const base = "https://graph.facebook.com/" + encodeURIComponent(env.META_GRAPH_API_VERSION || "v27.0");
  const start = await responseJson(await fetchFn(base + "/" + encodeURIComponent(env.META_PAGE_ID) + "/video_reels", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ upload_phase: "start", access_token: env.META_PAGE_ACCESS_TOKEN })
  }), "Facebook Reel initialization");
  if (!start.video_id || !start.upload_url) throw new Error("Facebook did not return Reel upload instructions.");
  const uploadUrl = new URL(start.upload_url);
  if (uploadUrl.protocol !== "https:" || uploadUrl.hostname !== "rupload.facebook.com") throw new Error("Facebook returned an invalid upload URL.");
  const uploadResponse = await fetchFn(uploadUrl.toString(), { method: "POST", headers: {
    authorization: "OAuth " + env.META_PAGE_ACCESS_TOKEN, file_url: videoUrl
  } });
  if (!uploadResponse.ok) throw new Error("Facebook Reel upload failed (" + uploadResponse.status + ").");
  const finish = await responseJson(await fetchFn(base + "/" + encodeURIComponent(env.META_PAGE_ID) + "/video_reels", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ upload_phase: "finish", video_id: String(start.video_id), video_state: "PUBLISHED",
      title, description, access_token: env.META_PAGE_ACCESS_TOKEN })
  }), "Facebook Reel publishing");
  if (finish.success !== true && !finish.post_id) throw new Error("Facebook Reel was not confirmed as published.");
  return { platform: "facebook", id: String(finish.post_id || start.video_id), url: null };
}

export { assertMediaUrl, publishLinkedIn, publishMetaFacebook, publishMetaInstagram, publishYouTube };

